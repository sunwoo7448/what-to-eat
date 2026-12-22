import type { TabId } from '../types';

/** 하단 탭 순서 (왼쪽 → 오른쪽). */
export const TAB_ORDER: readonly TabId[] = ['home', 'reels', 'game'];

/** 탭 전환으로 인정하는 최소 가로 이동 거리(px). */
export const SWIPE_MIN_DX = 60;

/** 가로 스와이프로 인정하기 위한 |dx| / |dy| 최소 비율 (세로 스크롤·릴스 넘기기와의 충돌 방지). */
export const SWIPE_DIRECTION_RATIO = 1.5;

/** 터치 시작 지점에서 확인한 무시 조건. */
export interface SwipeTargetInspection {
  /** `data-no-tab-swipe` 요소 또는 열린 모달·바텀시트(`role="dialog"`, `aria-modal="true"`) 내부 */
  inNoSwipeZone: boolean;
  /** 실제로 가로 스크롤이 되는 컨테이너(`overflow-x: auto | scroll`) 내부 */
  inHorizontalScroller: boolean;
  /** `input` · `textarea` · `select` · `contenteditable` 내부 */
  inFormControl: boolean;
}

/** 스와이프를 무시해야 하는 상황(모달 열림·룰렛 회전·멀티터치·가로 스크롤 영역 등). */
export interface SwipeGuardState extends Partial<SwipeTargetInspection> {
  modalOpen?: boolean;
  rouletteSpinning?: boolean;
  touchCount?: number;
}

export interface SwipeGesture {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

interface SwipeElementLike {
  tagName?: string;
  style?: { overflowX?: string };
  scrollWidth?: number;
  clientWidth?: number;
  parentElement?: SwipeElementLike | null;
  closest?: (selector: string) => unknown;
}

const NO_SWIPE_ATTR = 'data-no-tab-swipe';
const NO_SWIPE_ZONE_SELECTOR = `[${NO_SWIPE_ATTR}], [role="dialog"], [aria-modal="true"]`;
const FORM_CONTROL_SELECTOR = 'input, textarea, select, [contenteditable="true"]';

/**
 * 가로 이동량(dx)과 세로 이동량(dy)만으로 전환될 탭을 판정합니다.
 * - 왼쪽 스와이프(dx < 0) → 다음 탭 (홈 → 릴스 → 밸런스·룰렛)
 * - 오른쪽 스와이프(dx > 0) → 이전 탭 (밸런스·룰렛 → 릴스 → 홈)
 * - 양 끝에서는 순환하지 않고 null (동작 없음)
 * - |dx| < 60px 이거나 |dx| < |dy| * 1.5 이면 무시 (짧은 탭·세로 스크롤·대각선 스와이프)
 */
export function getTabSwipeTarget(activeTab: TabId, dx: number, dy: number): TabId | null {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;

  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX < SWIPE_MIN_DX) return null;
  if (absX < absY * SWIPE_DIRECTION_RATIO) return null;

  const currentIndex = TAB_ORDER.indexOf(activeTab);
  if (currentIndex < 0) return null;

  const nextIndex = dx < 0 ? currentIndex + 1 : currentIndex - 1;
  if (nextIndex < 0 || nextIndex >= TAB_ORDER.length) return null;
  return TAB_ORDER[nextIndex];
}

/** 모달 열림·룰렛 회전·멀티터치·가로 스크롤 영역 등 탭 스와이프를 무시해야 할 상황인지 판정합니다. */
export function shouldIgnoreTabSwipe(guard: SwipeGuardState): boolean {
  return Boolean(
    guard.modalOpen ||
      guard.rouletteSpinning ||
      (guard.touchCount ?? 1) > 1 ||
      guard.inNoSwipeZone ||
      guard.inHorizontalScroller ||
      guard.inFormControl,
  );
}

/** 제스처 좌표와 현재 탭·가드 상태를 합쳐 전환할 탭을 최종 판정합니다. */
export function resolveTabSwipe(
  gesture: SwipeGesture,
  activeTab: TabId,
  guard: SwipeGuardState = {},
): TabId | null {
  if (shouldIgnoreTabSwipe(guard)) return null;
  return getTabSwipeTarget(
    activeTab,
    gesture.endX - gesture.startX,
    gesture.endY - gesture.startY,
  );
}

function readOverflowX(element: SwipeElementLike): string {
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function' && element.tagName) {
    return window.getComputedStyle(element as unknown as Element).overflowX;
  }
  return element.style?.overflowX ?? '';
}

/**
 * `overflow-y: scroll`처럼 한 축만 지정해도 CSS 계산상 다른 축이 `auto`가 되므로
 * (예: 릴스 세로 스크롤 컨테이너) 실제로 가로로 넘치는 컨테이너인지 함께 확인합니다.
 */
function isHorizontallyScrollable(element: SwipeElementLike): boolean {
  const overflowX = readOverflowX(element);
  if (overflowX !== 'auto' && overflowX !== 'scroll') return false;
  const scrollWidth = element.scrollWidth ?? 0;
  const clientWidth = element.clientWidth ?? 0;
  return scrollWidth > clientWidth + 1;
}

/* ───────────────────────── 실시간 슬라이드 페이저 헬퍼 (v1.1.6-test) ───────────────────────── */

/** 드래그 축을 처음 잠그는 최소 손가락 이동 거리(px). */
export const DRAG_AXIS_LOCK_PX = 10;

/** 가로 축으로 잠그기 위한 `|dx| > |dy| * DRAG_AXIS_BIAS` 비율. */
export const DRAG_AXIS_BIAS = 1.15;

/** 양 끝 고무줄 저항 계수(0.28 → 민 거리의 28%만 따라 움직임). */
export const EDGE_RESISTANCE = 0.28;

/** 양 끝 고무줄 저항으로 허용되는 최대 이동 거리(px). */
export const EDGE_MAX_OVERSHOOT_PX = 72;

/** 놓을 때 거리 기준 전환 비율(뷰포트 너비의 22%). */
export const PAGER_DISTANCE_THRESHOLD_RATIO = 0.22;

/** 놓을 때 빠른 플릭으로 인정하는 최소 속도(px/ms). */
export const PAGER_FLICK_VELOCITY = 0.45;

/** 놓을 때 빠른 플릭으로 인정하는 최소 이동 거리(px). */
export const PAGER_FLICK_MIN_OFFSET_PX = 28;

/** 탭 전환 슬라이드 애니메이션 시간(ms). */
export const PAGER_TRANSITION_MS = 280;

/** 탭 전환 슬라이드 이징 곡선. */
export const PAGER_TRANSITION_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

export type DragAxis = 'h' | 'v' | null;

export interface PagerReleaseResult {
  /** 놓은 뒤 이동해야 할 탭 인덱스(0 ~ totalTabs - 1). */
  targetIndex: number;
  /** -1: 이전 탭(오른쪽으로 밀기), +1: 다음 탭(왼쪽으로 밀기), 0: 유지. */
  direction: -1 | 0 | 1;
  /** 탭이 실제로 바뀌는지 여부. */
  changed: boolean;
  /** 어떤 기준으로 판정했는지(디버그·테스트용). */
  reason: 'distance' | 'flick' | 'stay' | 'none';
}

/**
 * 손가락 이동량(dx, dy)으로 드래그 축을 1회 잠급니다.
 * - 이동 거리(`hypot(dx, dy)`)가 10px 미만이면 아직 잠그지 않고 `null`.
 * - `|dx| > |dy| * 1.15`이면 가로(`'h'`), 아니면 세로(`'v'`).
 * - `'v'`로 잠기면 손을 뗄 때까지 가로 페이저 이동은 0px이어야 합니다.
 */
export function resolveDragAxis(dx: number, dy: number): DragAxis {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (Math.hypot(absX, absY) < DRAG_AXIS_LOCK_PX) return null;
  return absX > absY * DRAG_AXIS_BIAS ? 'h' : 'v';
}

/**
 * 양 끝 탭(홈=0, 마지막=totalTabs-1)에서 바깥으로 미는 이동에 고무줄 저항을 적용합니다.
 * - 밀어낸 거리의 0.28배만 움직이고, 최대 ±72px로 제한합니다.
 * - 안쪽 탭이거나 안쪽 방향으로 움직이면 원래 이동량을 그대로 반환합니다.
 */
export function applyEdgeResistance(
  offsetPx: number,
  activeIndex: number,
  totalTabs: number,
): number {
  if (!Number.isFinite(offsetPx) || offsetPx === 0) return 0;
  if (!Number.isInteger(totalTabs) || totalTabs <= 0) return 0;
  if (!Number.isFinite(activeIndex)) return 0;

  const index = Math.max(0, Math.min(totalTabs - 1, Math.trunc(activeIndex)));
  const pushingPastStart = index === 0 && offsetPx > 0;
  const pushingPastEnd = index === totalTabs - 1 && offsetPx < 0;
  if (totalTabs === 1 || pushingPastStart || pushingPastEnd) {
    const resisted = offsetPx * EDGE_RESISTANCE;
    return Math.max(-EDGE_MAX_OVERSHOOT_PX, Math.min(EDGE_MAX_OVERSHOOT_PX, resisted));
  }
  return offsetPx;
}

/**
 * 손을 놓은 순간의 이동 거리·속도로 전환할 탭 인덱스를 판정합니다.
 * - 거리 기준: `|offsetPx| >= viewportWidth * 0.22`이면 해당 방향으로 전환.
 * - 빠른 플릭: `|velocityPxPerMs| >= 0.45` AND `|offsetPx| >= 28`이면 전환.
 * - 그 외에는 현재 탭 유지(제자리로 부드럽게 복귀).
 * - `offsetPx < 0`(왼쪽으로 밀기)은 다음 탭(+1), `offsetPx > 0`은 이전 탭(-1).
 * - 양 끝을 넘어가는 전환은 하지 않습니다(현재 탭 유지).
 */
export function resolvePagerRelease(
  offsetPx: number,
  velocityPxPerMs: number,
  viewportWidth: number,
  activeIndex: number,
  totalTabs: number,
): PagerReleaseResult {
  if (!Number.isInteger(totalTabs) || totalTabs <= 0) {
    return { targetIndex: 0, direction: 0, changed: false, reason: 'none' };
  }
  const fallbackIndex = Number.isFinite(activeIndex)
    ? Math.max(0, Math.min(totalTabs - 1, Math.trunc(activeIndex)))
    : 0;
  const stay = (reason: PagerReleaseResult['reason'] = 'stay'): PagerReleaseResult => ({
    targetIndex: fallbackIndex,
    direction: 0,
    changed: false,
    reason,
  });

  if (!Number.isFinite(offsetPx) || offsetPx === 0) return stay();
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) {
    // 뷰포트 너비를 알 수 없으면 거리 기준은 사용하지 않고 플릭 기준만 봅니다.
    const flickOnly =
      Number.isFinite(velocityPxPerMs) &&
      Math.abs(velocityPxPerMs) >= PAGER_FLICK_VELOCITY &&
      Math.abs(offsetPx) >= PAGER_FLICK_MIN_OFFSET_PX;
    if (!flickOnly) return stay();
    return stepTab(offsetPx, fallbackIndex, totalTabs, 'flick');
  }

  const absOffset = Math.abs(offsetPx);
  const velocity = Number.isFinite(velocityPxPerMs) ? Math.abs(velocityPxPerMs) : 0;
  const distanceMet = absOffset >= viewportWidth * PAGER_DISTANCE_THRESHOLD_RATIO;
  const flickMet = velocity >= PAGER_FLICK_VELOCITY && absOffset >= PAGER_FLICK_MIN_OFFSET_PX;
  if (!distanceMet && !flickMet) return stay();
  return stepTab(offsetPx, fallbackIndex, totalTabs, distanceMet ? 'distance' : 'flick');
}

function stepTab(
  offsetPx: number,
  currentIndex: number,
  totalTabs: number,
  reason: 'distance' | 'flick',
): PagerReleaseResult {
  const direction: -1 | 1 = offsetPx < 0 ? 1 : -1;
  const targetIndex = currentIndex + direction;
  if (targetIndex < 0 || targetIndex >= totalTabs) {
    return { targetIndex: currentIndex, direction: 0, changed: false, reason: 'stay' };
  }
  return { targetIndex, direction, changed: true, reason };
}

/** 탭 인덱스를 300% 트랙 기준 translate 퍼센트로 변환합니다(홈 0%, 릴스 -33.333%, 게임 -66.667%). */
export function getTabTranslatePercent(
  activeIndex: number,
  totalTabs: number = TAB_ORDER.length,
): number {
  if (!Number.isFinite(activeIndex) || !Number.isInteger(totalTabs) || totalTabs <= 0) return 0;
  const clamped = Math.max(0, Math.min(totalTabs - 1, Math.trunc(activeIndex)));
  if (clamped === 0) return 0;
  return -(clamped * 100) / totalTabs;
}

/**
 * 트랙에 적용할 GPU `translate3d` 문자열을 만듭니다.
 * `dragOffsetPx`가 0이면 순수 퍼센트 이동, 아니면 `calc(퍼센트 ± px)`로 실시간 오프셋을 더합니다.
 */
export function buildTrackTransform(
  activeIndex: number,
  totalTabs: number = TAB_ORDER.length,
  dragOffsetPx: number = 0,
): string {
  const basePercent = getTabTranslatePercent(activeIndex, totalTabs);
  if (!Number.isFinite(dragOffsetPx) || dragOffsetPx === 0) {
    return `translate3d(${basePercent}%, 0, 0)`;
  }
  const rounded = Math.round(dragOffsetPx * 100) / 100;
  if (rounded === 0) return `translate3d(${basePercent}%, 0, 0)`;
  const sign = rounded > 0 ? '+' : '-';
  return `translate3d(calc(${basePercent}% ${sign} ${Math.abs(rounded)}px), 0, 0)`;
}

/** 터치가 시작된 DOM 요소에서 스와이프 무시 조건을 조사합니다. */
export function inspectSwipeTarget(target: EventTarget | null): SwipeTargetInspection {
  const inspection: SwipeTargetInspection = {
    inNoSwipeZone: false,
    inHorizontalScroller: false,
    inFormControl: false,
  };

  if (!target || typeof target !== 'object') return inspection;
  const startElement = target as unknown as SwipeElementLike;
  if (typeof startElement.closest !== 'function' || typeof startElement.tagName !== 'string') {
    return inspection;
  }

  if (startElement.closest(NO_SWIPE_ZONE_SELECTOR)) {
    inspection.inNoSwipeZone = true;
  }
  if (startElement.closest(FORM_CONTROL_SELECTOR)) {
    inspection.inFormControl = true;
  }

  let node: SwipeElementLike | null = startElement;
  let visited = 0;
  while (node && visited < 200) {
    if (isHorizontallyScrollable(node)) {
      inspection.inHorizontalScroller = true;
      break;
    }
    node = node.parentElement ?? null;
    visited += 1;
  }

  return inspection;
}
