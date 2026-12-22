import { useEffect, useRef } from 'react';
import type { TabId } from '../types';
import { inspectSwipeTarget, resolveTabSwipe, shouldIgnoreTabSwipe } from '../utils/swipe';

export interface UseTabSwipeOptions {
  activeTab: TabId;
  onChangeTab: (tab: TabId) => void;
  /** 상세 시트·위치 모달 등 열린 모달이 있으면 true */
  modalOpen?: boolean;
  /** 룰렛 회전 중이면 true */
  rouletteSpinning?: boolean;
}

interface TouchStartRecord {
  x: number;
  y: number;
  ignore: boolean;
}

/**
 * 메인 콘텐츠 영역에 좌우 스와이프로 하단 탭을 전환하는 훅.
 * `touchstart`/`touchend`를 `{ passive: true }`로 등록해 스크롤 성능을 해치지 않습니다.
 */
export function useTabSwipe({
  activeTab,
  onChangeTab,
  modalOpen = false,
  rouletteSpinning = false,
}: UseTabSwipeOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const startRef = useRef<TouchStartRecord | null>(null);
  const stateRef = useRef({ activeTab, onChangeTab, modalOpen, rouletteSpinning });
  stateRef.current = { activeTab, onChangeTab, modalOpen, rouletteSpinning };

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const handleTouchStart = (event: TouchEvent) => {
      // 멀티핑거 터치는 스와이프로 처리하지 않습니다.
      if (event.touches.length > 1) {
        startRef.current = null;
        return;
      }
      const touch = event.touches[0];
      if (!touch) {
        startRef.current = null;
        return;
      }
      const state = stateRef.current;
      const inspection = inspectSwipeTarget(event.target);
      startRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        ignore: shouldIgnoreTabSwipe({
          modalOpen: state.modalOpen,
          rouletteSpinning: state.rouletteSpinning,
          ...inspection,
        }),
      };
    };

    const handleTouchEnd = (event: TouchEvent) => {
      const start = startRef.current;
      startRef.current = null;
      if (!start || start.ignore) return;
      // 두 번째 손가락이 남아 있거나 취소된 터치(changedTouches ≠ 1)는 무시합니다.
      if (event.touches.length > 0 || event.changedTouches.length !== 1) return;
      const touch = event.changedTouches[0];
      if (!touch) return;

      const state = stateRef.current;
      const nextTab = resolveTabSwipe(
        { startX: start.x, startY: start.y, endX: touch.clientX, endY: touch.clientY },
        state.activeTab,
        { modalOpen: state.modalOpen, rouletteSpinning: state.rouletteSpinning },
      );
      if (nextTab) state.onChangeTab(nextTab);
    };

    const handleTouchCancel = () => {
      startRef.current = null;
    };

    node.addEventListener('touchstart', handleTouchStart, { passive: true });
    node.addEventListener('touchend', handleTouchEnd, { passive: true });
    node.addEventListener('touchcancel', handleTouchCancel, { passive: true });

    return () => {
      node.removeEventListener('touchstart', handleTouchStart);
      node.removeEventListener('touchend', handleTouchEnd);
      node.removeEventListener('touchcancel', handleTouchCancel);
    };
  }, []);

  return containerRef;
}
