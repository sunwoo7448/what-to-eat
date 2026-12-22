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
