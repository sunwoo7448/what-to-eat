import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { TabId } from '../types';
import {
  PAGER_TRANSITION_EASING,
  PAGER_TRANSITION_MS,
  TAB_ORDER,
  applyEdgeResistance,
  buildTrackTransform,
  inspectSwipeTarget,
  resolveDragAxis,
  resolvePagerRelease,
  shouldIgnoreTabSwipe,
  type DragAxis,
} from '../utils/swipe';

export interface UseTabSwipeOptions {
  activeTab: TabId;
  onChangeTab: (tab: TabId) => void;
  /** 상세 시트·위치 모달·홈 보관함/카테고리 시트 등 열린 모달이 있으면 true */
  modalOpen?: boolean;
  /** 룰렛 회전 중이면 true */
  rouletteSpinning?: boolean;
}

export interface TabSwipeController {
  /** 3개 패널을 감싸는 페이저 뷰포트에 연결 */
  viewportRef: RefObject<HTMLDivElement | null>;
  /** `flex w-[300%]` 슬라이드 트랙에 연결 (드래그 중 GPU transform 직접 제어) */
  trackRef: RefObject<HTMLDivElement | null>;
  /** 가로 드래그(페이저 이동)가 진행 중인지 */
  isDragging: boolean;
  /** 전환 스냅 애니메이션(또는 탭 클릭 슬라이드)이 진행 중인지 — 이 동안에만 GPU will-change를 켭니다 */
  isTransitioning: boolean;
  /** 마지막으로 놓은 순간의 저항 반영 오프셋(px) — 놓은 뒤 320ms 후 0으로 초기화 */
  dragOffsetPx: number;
}

interface VelocitySample {
  x: number;
  t: number;
}

interface GestureRecord {
  startX: number;
  startY: number;
  startTime: number;
  axis: DragAxis;
  ignore: boolean;
  offsetPx: number;
  samples: VelocitySample[];
}

const TRANSITION_STYLE = `transform ${PAGER_TRANSITION_MS}ms ${PAGER_TRANSITION_EASING}`;
const VELOCITY_WINDOW_MS = 100;
const MAX_VELOCITY_SAMPLES = 20;

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

/** 최근 100ms 샘플로 손가락 속도(px/ms)를 계산합니다. */
function computeVelocity(samples: VelocitySample[], endX: number, endTime: number): number {
  const recent = samples.filter((sample) => endTime - sample.t <= VELOCITY_WINDOW_MS);
  const first = recent[0];
  if (!first) return 0;
  const dt = endTime - first.t;
  if (dt <= 0) return 0;
  const velocity = (endX - first.x) / dt;
  return Number.isFinite(velocity) ? velocity : 0;
}

function currentTabIndex(tab: TabId): number {
  const index = TAB_ORDER.indexOf(tab);
  return index < 0 ? 0 : index;
}

/**
 * 메인 콘텐츠 3개 탭을 인스타그램처럼 손가락을 실시간으로 따라오는 GPU 슬라이드 페이저로 전환하는 훅.
 *
 * - 드래그 중에는 React 리렌더 없이 `trackRef.current.style.transform`을
 *   `translate3d(...)`로 직접 갱신(`transition: none`)해 60fps를 유지합니다.
 * - `touchend`/`touchcancel` 시에만 `transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1)`로
 *   목표 위치에 스냅하고 탭 상태를 변경합니다.
 * - `touchstart`/`touchend`/`touchcancel`은 `{ passive: true }`, `touchmove`만 조건부 `{ passive: false }`로
 *   등록하며, 세로(`'v'`)로 잠긴 제스처에서는 `preventDefault()`를 절대 호출하지 않습니다.
 */
export function useTabSwipe({
  activeTab,
  onChangeTab,
  modalOpen = false,
  rouletteSpinning = false,
}: UseTabSwipeOptions): TabSwipeController {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);

  const stateRef = useRef({ activeTab, onChangeTab, modalOpen, rouletteSpinning });
  stateRef.current = { activeTab, onChangeTab, modalOpen, rouletteSpinning };

  const gestureRef = useRef<GestureRecord | null>(null);
  const draggingRef = useRef(false);
  const resetTimerRef = useRef<number | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const didMountRef = useRef(false);

  /**
   * 전환 애니메이션(PAGER_TRANSITION_MS)이 끝날 때까지 `isTransitioning`을 켜 둡니다.
   * App은 이 값이 true이거나 드래그 중일 때만 트랙에 `will-change: transform`을 적용해
   * 평상시(세로 스크롤 중)에는 GPU 합성 레이어를 해제합니다.
   */
  const beginTransitionWindow = useCallback(() => {
    setIsTransitioning(true);
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = window.setTimeout(() => {
      transitionTimerRef.current = null;
      setIsTransitioning(false);
    }, PAGER_TRANSITION_MS + 40);
  }, []);

  const applyTrackOffset = useCallback((index: number, offsetPx: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.style.transition = 'none';
    track.style.transform = buildTrackTransform(index, TAB_ORDER.length, offsetPx);
  }, []);

  const snapTrackTo = useCallback((index: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.style.transition = TRANSITION_STYLE;
    track.style.transform = buildTrackTransform(index, TAB_ORDER.length, 0);
  }, []);

  const resetDragState = useCallback(
    (offsetPx: number) => {
      draggingRef.current = false;
      setIsDragging(false);
      setDragOffsetPx(offsetPx);
      beginTransitionWindow();
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
      resetTimerRef.current = window.setTimeout(() => {
        resetTimerRef.current = null;
        setDragOffsetPx(0);
      }, PAGER_TRANSITION_MS + 40);
    },
    [beginTransitionWindow],
  );

  useEffect(() => {
    const node = viewportRef.current;
    if (!node) return;

    const cancelGesture = () => {
      const gesture = gestureRef.current;
      gestureRef.current = null;
      if (!gesture) return;
      if (gesture.axis === 'h' && draggingRef.current) {
        const index = currentTabIndex(stateRef.current.activeTab);
        snapTrackTo(index);
        resetDragState(0);
      }
    };

    const handleTouchStart = (event: TouchEvent) => {
      // 멀티핑거 터치는 스와이프로 처리하지 않습니다.
      if (event.touches.length > 1) {
        cancelGesture();
        return;
      }
      const touch = event.touches[0];
      if (!touch) {
        gestureRef.current = null;
        return;
      }
      const state = stateRef.current;
      const inspection = inspectSwipeTarget(event.target);
      const ignore = shouldIgnoreTabSwipe({
        modalOpen: state.modalOpen,
        rouletteSpinning: state.rouletteSpinning,
        touchCount: event.touches.length,
        ...inspection,
      });
      const now = nowMs();
      gestureRef.current = {
        startX: touch.clientX,
        startY: touch.clientY,
        startTime: now,
        axis: null,
        ignore,
        offsetPx: 0,
        samples: [{ x: touch.clientX, t: now }],
      };
    };

    const handleTouchMove = (event: TouchEvent) => {
      const gesture = gestureRef.current;
      if (!gesture || gesture.ignore) return;
      const state = stateRef.current;
      if (state.modalOpen || state.rouletteSpinning) {
        cancelGesture();
        return;
      }
      if (event.touches.length > 1) {
        cancelGesture();
        return;
      }
      const touch = event.touches[0];
      if (!touch) return;

      const dx = touch.clientX - gesture.startX;
      const dy = touch.clientY - gesture.startY;

      if (gesture.axis === null) {
        const axis = resolveDragAxis(dx, dy);
        if (axis === null) return;
        gesture.axis = axis;
        if (axis === 'v') {
          // 세로로 잠긴 제스처: 손을 뗄 때까지 페이저 이동 0px, preventDefault 금지(릴스·홈 스크롤 유지)
          return;
        }
        // 가로로 잠긴 순간부터만 페이저를 움직입니다.
        draggingRef.current = true;
        setIsDragging(true);
      }
      if (gesture.axis !== 'h') return;

      if (event.cancelable) event.preventDefault();

      const index = currentTabIndex(state.activeTab);
      const offset = applyEdgeResistance(dx, index, TAB_ORDER.length);
      gesture.offsetPx = offset;
      gesture.samples.push({ x: touch.clientX, t: nowMs() });
      if (gesture.samples.length > MAX_VELOCITY_SAMPLES) gesture.samples.shift();
      applyTrackOffset(index, offset);
    };

    const handleTouchEnd = (event: TouchEvent) => {
      const gesture = gestureRef.current;
      if (!gesture) return;
      if (gesture.ignore) {
        gestureRef.current = null;
        return;
      }
      // 두 번째 손가락이 남아 있거나 취소된 터치(changedTouches ≠ 1)는 무시하고 제자리로 복귀합니다.
      if (event.touches.length > 0 || event.changedTouches.length !== 1) {
        cancelGesture();
        return;
      }
      const touch = event.changedTouches[0];
      if (!touch) {
        cancelGesture();
        return;
      }
      if (gesture.axis !== 'h' || !draggingRef.current) {
        gestureRef.current = null;
        return;
      }

      const state = stateRef.current;
      const index = currentTabIndex(state.activeTab);
      const now = nowMs();
      gesture.samples.push({ x: touch.clientX, t: now });
      const dx = touch.clientX - gesture.startX;
      const offset = applyEdgeResistance(dx, index, TAB_ORDER.length);
      const velocity = computeVelocity(gesture.samples, touch.clientX, now);
      const viewportWidth =
        viewportRef.current?.clientWidth ??
        (typeof window !== 'undefined' ? window.innerWidth : 0);

      const release = resolvePagerRelease(
        offset,
        velocity,
        viewportWidth,
        index,
        TAB_ORDER.length,
      );
      const targetIndex = release.changed ? release.targetIndex : index;

      gestureRef.current = null;
      snapTrackTo(targetIndex);
      resetDragState(offset);

      if (release.changed) {
        const nextTab = TAB_ORDER[targetIndex];
        if (nextTab) state.onChangeTab(nextTab);
      }
    };

    const handleTouchCancel = () => {
      cancelGesture();
    };

    node.addEventListener('touchstart', handleTouchStart, { passive: true });
    node.addEventListener('touchmove', handleTouchMove, { passive: false });
    node.addEventListener('touchend', handleTouchEnd, { passive: true });
    node.addEventListener('touchcancel', handleTouchCancel, { passive: true });

    return () => {
      node.removeEventListener('touchstart', handleTouchStart);
      node.removeEventListener('touchmove', handleTouchMove);
      node.removeEventListener('touchend', handleTouchEnd);
      node.removeEventListener('touchcancel', handleTouchCancel);
    };
  }, [applyTrackOffset, resetDragState, snapTrackTo]);

  // 하단 탭바 클릭처럼 훅 밖에서 activeTab이 바뀐 경우에도 슬라이드 애니메이션 시간 동안
  // will-change: transform을 켜 둡니다(첫 마운트는 제외).
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    beginTransitionWindow();
  }, [activeTab, beginTransitionWindow]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }
    };
  }, []);

  return { viewportRef, trackRef, isDragging, isTransitioning, dragOffsetPx };
}
