import type { PriceTier, Restaurant } from '../types';
import { resolveFoodPhotoKey } from './foodPhoto';
import type { FoodPhotoKey } from './foodPhoto';

/** 큰 틀 음식 갈래 (1단계) */
export type BigFrameId =
  | 'korean'
  | 'japanese'
  | 'chinese'
  | 'western'
  | 'bunsik'
  | 'asian'
  | 'chicken'
  | 'cafe';

export interface BigFrameDefinition {
  id: BigFrameId;
  label: string;
  emoji: string;
  /** 갈래 대표 사진 키 (`public/food/<photoKey>.jpg`) */
  photoKey: FoodPhotoKey;
}

export const BIG_FRAMES: BigFrameDefinition[] = [
  { id: 'korean', label: '한식', emoji: '🍚', photoKey: 'korean' },
  { id: 'japanese', label: '일식', emoji: '🍣', photoKey: 'sushi' },
  { id: 'chinese', label: '중식', emoji: '🥟', photoKey: 'chinese' },
  { id: 'western', label: '양식', emoji: '🍝', photoKey: 'pasta' },
  { id: 'bunsik', label: '분식', emoji: '🍢', photoKey: 'tteokbokki' },
  { id: 'asian', label: '아시안', emoji: '🍜', photoKey: 'pho' },
  { id: 'chicken', label: '치킨·야식', emoji: '🍗', photoKey: 'chicken' },
  { id: 'cafe', label: '카페·디저트', emoji: '🍰', photoKey: 'cake' },
];

/** 음식 사진 키 → 큰 틀 갈래 */
export const PHOTO_KEY_TO_BIG_FRAME: Record<FoodPhotoKey, BigFrameId | null> = {
  korean: 'korean',
  budae: 'korean',
  gukbap: 'korean',
  kalguksu: 'korean',
  naengmyeon: 'korean',
  bibimbap: 'korean',
  jeyuk: 'korean',
  bossam: 'korean',
  gopchang: 'korean',
  galbi: 'korean',
  bbq: 'korean',
  dakgalbi: 'korean',
  samgyetang: 'korean',
  sushi: 'japanese',
  japanese: 'japanese',
  donkatsu: 'japanese',
  ramen: 'japanese',
  udon: 'japanese',
  sashimi: 'japanese',
  chinese: 'chinese',
  malatang: 'chinese',
  western: 'western',
  pizza: 'western',
  pasta: 'western',
  burger: 'western',
  buffet: 'western',
  salad: 'western',
  bunsik: 'bunsik',
  tteokbokki: 'bunsik',
  gimbap: 'bunsik',
  pho: 'asian',
  chicken: 'chicken',
  dakbal: 'chicken',
  fried_chicken: 'chicken',
  dakgangjeong: 'chicken',
  cafe: 'cafe',
  bakery: 'cafe',
  hodugwaja: 'cafe',
  cake: 'cafe',
  bingsu: 'cafe',
  // v1.1.19-test 신규 22종
  jjajang: 'chinese',
  jjambbong: 'chinese',
  tangsuyuk: 'chinese',
  yangkochi: 'chinese',
  jokbal: 'korean',
  kimchi_jjigae: 'korean',
  doenjang_jjigae: 'korean',
  sundubu: 'korean',
  gamjatang: 'korean',
  seolleongtang: 'korean',
  janchi_guksu: 'korean',
  grilled_fish: 'korean',
  eel: 'korean',
  shabu: 'korean',
  juk: 'korean',
  soba: 'japanese',
  donburi: 'japanese',
  curry: 'japanese',
  sandwich: 'western',
  taco: 'western',
  default: null,
};

export type PlaceForBalance = Pick<
  Restaurant,
  'id' | 'name' | 'foodCategory' | 'signatureMenu' | 'description' | 'tags' | 'price'
>;

type ClassifiablePlace = Pick<Restaurant, 'name' | 'foodCategory' | 'signatureMenu'>;

/** 큰 틀 분류에 사용하는 가게 텍스트 (이름 + 카테고리 + 대표 메뉴) */
export function classifyBigFrame(restaurant: ClassifiablePlace): BigFrameId | null {
  const photoKey = resolveFoodPhotoKey({
    name: restaurant.name,
    category: restaurant.foodCategory,
    subCategory: restaurant.signatureMenu,
  });
  return PHOTO_KEY_TO_BIG_FRAME[photoKey];
}

export function filterPlacesByFrame<T extends ClassifiablePlace>(
  places: T[],
  frame: BigFrameId | null,
): T[] {
  if (frame === null) return places;
  return places.filter((place) => classifyBigFrame(place) === frame);
}

export interface BigFrameCount {
  frame: BigFrameDefinition;
  count: number;
}

/** 주변에 실제로 존재하는 갈래만 BIG_FRAMES 순서대로 후보 수와 함께 반환 */
export function availableBigFrames<T extends ClassifiablePlace>(places: T[]): BigFrameCount[] {
  const counts = new Map<BigFrameId, number>();
  for (const place of places) {
    const id = classifyBigFrame(place);
    if (id === null) continue;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return BIG_FRAMES.filter((frame) => (counts.get(frame.id) ?? 0) > 0).map((frame) => ({
    frame,
    count: counts.get(frame.id) as number,
  }));
}

/* ───────────────────────── 2단계: 스타일 대비 축 ───────────────────────── */

export type StyleAxisId = 'staple' | 'cooking' | 'flavor' | 'hearty';
export type StyleSide = 'left' | 'right';

export interface StyleAxisDefinition {
  id: StyleAxisId;
  question: string;
  leftLabel: string;
  rightLabel: string;
  leftEmoji: string;
  rightEmoji: string;
  leftPhotoKey: FoodPhotoKey;
  rightPhotoKey: FoodPhotoKey;
  classify: (place: PlaceForBalance) => StyleSide | null;
}

function buildPlaceText(place: PlaceForBalance): string {
  // 태그(분류용 라벨)는 제외하고 이름·카테고리·대표 메뉴·설명만 사용합니다.
  return [place.name, place.foodCategory, place.signatureMenu ?? '', place.description]
    .join(' ')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function matchesAny(text: string, keywords: string[]): boolean {
  return keywords.some((keyword) => text.includes(keyword.toLowerCase()));
}

const NOODLE_KEYWORDS = [
  '국수',
  '칼국수',
  '칼제비',
  '수제비',
  '라멘',
  '우동',
  '소바',
  '모밀',
  '파스타',
  '스파게티',
  '쌀국수',
  '냉면',
  '밀면',
  '막국수',
  '짜장',
  '짬뽕',
  '라면',
  '쫄면',
  '소면',
  '비빔국수',
  '잔치국수',
  '우육면',
  '돈코츠',
  '알리오',
  '까르보나라',
  '봉골레',
  '라자냐',
  '분짜',
  '팟타이',
  '면요리',
  '면류',
];

const RICE_KEYWORDS = [
  '밥',
  '국밥',
  '비빔밥',
  '덮밥',
  '초밥',
  '김밥',
  '주먹밥',
  '솥밥',
  '백반',
  '정식',
  '도시락',
  '카레',
  '규동',
  '돈부리',
  '텐동',
  '사케동',
  '볶음밥',
  '오므라이스',
  '필라프',
  '보리밥',
  '죽',
  '커리',
  '스시',
];

const SOUP_KEYWORDS = [
  '국물',
  '찌개',
  '국밥',
  '국수',
  '칼국수',
  '칼제비',
  '수제비',
  '라멘',
  '우동',
  '소바',
  '모밀',
  '쌀국수',
  '베트남',
  '태국',
  '팟타이',
  '분짜',
  '반미',
  '냉면',
  '밀면',
  '막국수',
  '마라탕',
  '마라',
  '훠궈',
  '전골',
  '샤브샤브',
  '부대',
  '해장국',
  '설렁탕',
  '감자탕',
  '곰탕',
  '삼계탕',
  '백숙',
  '육개장',
  '추어탕',
  '갈비탕',
  '짬뽕',
  '순두부',
  '어묵',
  '오뎅',
  '잔치국수',
  '닭한마리',
  '닭곰탕',
  '알탕',
  '매운탕',
  '북어탕',
  '만둣국',
  '떡국',
  '돈코츠',
  '죽',
];

const GRILL_KEYWORDS = [
  '구이',
  '볶음',
  '볶',
  '불고기',
  '제육',
  '삼겹살',
  '삼겹',
  '목살',
  '항정살',
  '갈비',
  '닭갈비',
  '숯불',
  '화로',
  '바베큐',
  '스테이크',
  '곱창',
  '막창',
  '대창',
  '양구이',
  '양꼬치',
  '마라샹궈',
  '쭈꾸미',
  '낙지',
  '오징어볶음',
  '닭발',
  '불닭발',
  '떡볶이',
  '훈제',
  '주물럭',
  '철판',
  '짜장',
];

const SPICY_KEYWORDS = [
  '매콤',
  '매운',
  '얼큰',
  '칼칼',
  '불맛',
  '불닭',
  '닭발',
  '마라',
  '떡볶이',
  '제육',
  '짬뽕',
  '김치찌개',
  '부대찌개',
  '순두부',
  '육개장',
  '닭갈비',
  '쭈꾸미',
  '낙지',
  '오징어볶음',
  '양념',
  '매운탕',
  '청양',
  '고추',
  '스파이시',
  '칠리',
  '똠얌',
  '불족발',
  '차돌짬뽕',
];

const MILD_KEYWORDS = [
  '담백',
  '순한',
  '맑은',
  '하얀',
  '백숙',
  '삼계탕',
  '설렁탕',
  '곰탕',
  '국밥',
  '초밥',
  '사시미',
  '숙성회',
  '우동',
  '소바',
  '모밀',
  '라멘',
  '돈코츠',
  '짜장',
  '돈카츠',
  '돈까스',
  '가츠',
  '샐러드',
  '샌드위치',
  '포케',
  '카페',
  '디저트',
  '케이크',
  '빙수',
  '요거트',
  '아이스크림',
  '간장',
  '소금',
  '참치',
  '연어',
  '냉면',
  '밀면',
  '막국수',
  '칼국수',
  '칼제비',
  '수제비',
  '잔치국수',
  '국수',
  '만두',
  '보쌈',
  '족발',
  '스테이크',
  '파스타',
  '리조또',
  '브런치',
  '아메리카노',
  '커피',
  '베이커리',
  '호두과자',
  '와플',
  '피자',
  '불고기',
  '삼겹살',
  '정식',
  '쌈밥',
  '보리밥',
  '두부',
  '죽',
  '김밥',
  '주먹밥',
  '도시락',
  '규동',
  '카레',
  '커리',
];

const LIGHT_KEYWORDS = [
  '샐러드',
  '포케',
  '샌드위치',
  '서브웨이',
  '카페',
  '브런치',
  '디저트',
  '케이크',
  '마카롱',
  '빙수',
  '요거트',
  '아이스크림',
  '젤라또',
  '커피',
  '아메리카노',
  '베이커리',
  '빵',
  '호두과자',
  '호밀호두',
  '와플',
  '토스트',
  '베이글',
  '국수',
  '칼국수',
  '칼제비',
  '수제비',
  '우동',
  '소바',
  '모밀',
  '쌀국수',
  '초밥',
  '스시',
  '사시미',
  '숙성회',
  '물회',
  '김밥',
  '삼각김밥',
  '주먹밥',
  '도시락',
  '떡볶이',
  '분식',
  '만두',
  '죽',
  '덮밥',
  '파스타',
  '어묵',
  '오뎅',
  '핫도그',
];

const HEARTY_KEYWORDS = [
  '든든',
  '뷔페',
  '고기',
  '구이',
  '삼겹살',
  '삼겹',
  '갈비',
  '보쌈',
  '족발',
  '곱창',
  '막창',
  '대창',
  '찌개',
  '전골',
  '샤브샤브',
  '부대',
  '감자탕',
  '삼계탕',
  '백숙',
  '국밥',
  '해장국',
  '설렁탕',
  '곰탕',
  '육개장',
  '치킨',
  '제육',
  '불고기',
  '닭갈비',
  '돌솥',
  '비빔밥',
  '정식',
  '백반',
  '카레',
  '라멘',
  '돈카츠',
  '돈까스',
  '버거',
  '스테이크',
  '마라탕',
  '훠궈',
  '양꼬치',
  '파스타',
  '피자',
];

export const STYLE_AXES: StyleAxisDefinition[] = [
  {
    id: 'staple',
    question: '오늘은 면 vs 밥?',
    leftLabel: '면',
    rightLabel: '밥',
    leftEmoji: '🍜',
    rightEmoji: '🍚',
    leftPhotoKey: 'ramen',
    rightPhotoKey: 'bibimbap',
    classify: (place) => {
      const text = buildPlaceText(place);
      if (matchesAny(text, NOODLE_KEYWORDS)) return 'left';
      if (matchesAny(text, RICE_KEYWORDS)) return 'right';
      return null;
    },
  },
  {
    id: 'cooking',
    question: '국물·찌개 vs 구이·볶음?',
    leftLabel: '국물·찌개',
    rightLabel: '구이·볶음',
    leftEmoji: '🍲',
    rightEmoji: '🔥',
    leftPhotoKey: 'budae',
    rightPhotoKey: 'bbq',
    classify: (place) => {
      const text = buildPlaceText(place);
      const tokens = text.split(/[\s·,/()]+/);
      if (matchesAny(text, SOUP_KEYWORDS) || tokens.includes('포')) return 'left';
      if (matchesAny(text, GRILL_KEYWORDS)) return 'right';
      return null;
    },
  },
  {
    id: 'flavor',
    question: '매콤 vs 담백?',
    leftLabel: '매콤',
    rightLabel: '담백',
    leftEmoji: '🌶️',
    rightEmoji: '🍥',
    leftPhotoKey: 'dakgalbi',
    rightPhotoKey: 'samgyetang',
    classify: (place) => {
      const text = buildPlaceText(place);
      if (matchesAny(text, SPICY_KEYWORDS)) return 'left';
      if (matchesAny(text, MILD_KEYWORDS)) return 'right';
      return null;
    },
  },
  {
    id: 'hearty',
    question: '가볍게 vs 든든하게?',
    leftLabel: '가볍게',
    rightLabel: '든든하게',
    leftEmoji: '🥗',
    rightEmoji: '🍖',
    leftPhotoKey: 'salad',
    rightPhotoKey: 'galbi',
    classify: (place) => {
      const text = buildPlaceText(place);
      if (matchesAny(text, LIGHT_KEYWORDS)) return 'left';
      if (matchesAny(text, HEARTY_KEYWORDS)) return 'right';
      return null;
    },
  },
];

export interface AxisCounts<T> {
  left: T[];
  right: T[];
  undecided: T[];
}

export function evaluateStyleAxis<T extends PlaceForBalance>(
  places: T[],
  axis: StyleAxisDefinition,
): AxisCounts<T> {
  const left: T[] = [];
  const right: T[] = [];
  const undecided: T[] = [];
  for (const place of places) {
    const side = axis.classify(place);
    if (side === 'left') left.push(place);
    else if (side === 'right') right.push(place);
    else undecided.push(place);
  }
  return { left, right, undecided };
}

export function applyStyleChoice<T extends PlaceForBalance>(
  places: T[],
  axis: StyleAxisDefinition,
  side: StyleSide | null,
): T[] {
  if (side === null) return places;
  return places.filter((place) => axis.classify(place) === side);
}

export interface AxisStep<T> {
  axis: StyleAxisDefinition;
  counts: AxisCounts<T>;
}

/** 현재 후보에서 아직 묻지 않은 축 중 양쪽이 모두 존재하는 첫 축 */
export function findNextApplicableAxis<T extends PlaceForBalance>(
  places: T[],
  askedAxisIds: StyleAxisId[],
): AxisStep<T> | null {
  for (const axis of STYLE_AXES) {
    if (askedAxisIds.includes(axis.id)) continue;
    const counts = evaluateStyleAxis(places, axis);
    if (counts.left.length > 0 && counts.right.length > 0) {
      return { axis, counts };
    }
  }
  return null;
}

/* ───────────────────────── 3단계: 가격대 ───────────────────────── */

export interface PriceEvaluation<T> {
  list: T[];
  /** 3단계 가격 필터에서 가격 정보가 없어 제외된 가게 수 */
  excludedUnknownPriceCount: number;
  /** 통과 후보 전부의 price가 null이라 가격 필터를 건너뛴 경우 true */
  skippedPriceFilter: boolean;
}

/**
 * 3단계 가격 필터.
 * - 후보 중 가격이 있는 가게가 하나라도 있으면 가격대에 맞는 가게만 남기고 가격 정보가 없는 가게는 제외합니다.
 * - 후보가 1곳 이상인데 전부 price === null이면 0곳으로 막히지 않게 가격 필터를 건너뜁니다.
 */
export function applyPriceTier<T extends { price: number | null }>(
  places: T[],
  priceTier: PriceTier | null,
): PriceEvaluation<T> {
  if (priceTier === null) {
    return { list: places, excludedUnknownPriceCount: 0, skippedPriceFilter: false };
  }

  const hasKnownPrice = places.some((place) => place.price !== null);
  if (places.length > 0 && !hasKnownPrice) {
    return { list: places, excludedUnknownPriceCount: 0, skippedPriceFilter: true };
  }

  const excludedUnknownPriceCount = places.filter((place) => place.price === null).length;
  const list = places.filter((place) => {
    if (place.price === null) return false;
    return priceTier === 'under_10k' ? place.price <= 10000 : place.price > 10000;
  });

  return { list, excludedUnknownPriceCount, skippedPriceFilter: false };
}

/* ───────────────────────── 전체 흐름 상태 ───────────────────────── */

export interface BalanceSelection {
  /** 1단계(큰 갈래)를 이미 물어봤는지. false면 아직 1단계 질문 중 */
  frameDecided: boolean;
  /** null = 상관없어(전체) */
  frame: BigFrameId | null;
  /** 축별 선택. key 없음 = 아직 안 물어봄, null = 상관없어 */
  styles: Partial<Record<StyleAxisId, StyleSide | null>>;
  priceTier: PriceTier | null;
}

export const INITIAL_BALANCE_SELECTION: BalanceSelection = {
  frameDecided: false,
  frame: null,
  styles: {},
  priceTier: null,
};

export type BalanceStage = 'frame' | 'style' | 'price' | 'result';

export interface BalanceFlow<T> {
  stage: BalanceStage;
  /** 1단계 갈래 필터 후 후보 */
  framePlaces: T[];
  /** 지금까지 선택을 적용한 현재 후보 */
  currentPlaces: T[];
  /** 주변에 실제로 존재하는 갈래 + 후보 수 (1단계 카드용) */
  frameCounts: BigFrameCount[];
  /** 지금 화면에 물어볼 2단계 축 (stage === 'style'일 때) */
  currentAxis: AxisStep<T> | null;
  /** 선택 완료(stage === 'result')일 때 최종 후보 */
  finalPlaces: T[];
  /** 3단계 가격 필터에서 가격 정보가 없어 제외된 수 */
  excludedUnknownPriceCount: number;
  /** 전원 가격 정보 없음으로 3단계를 건너뛴 경우 true */
  skippedPriceFilter: boolean;
  /** 가격대 선택이 적용된 경우 true */
  priceApplied: boolean;
  /** 3단계 가격대별 후보 수 (가격 있는 가지만) */
  priceCounts: { under10k: number; over10k: number; unknown: number };
}

/** 1단계 갈래 선택: 이전 스타일·가격 선택은 초기화 */
export function applyFrameSelection(frame: BigFrameId | null): BalanceSelection {
  return { frameDecided: true, frame, styles: {}, priceTier: null };
}

/** 2단계 축 선택: 해당 축 뒤의 선택은 초기화(앞선 축은 유지) */
export function applyStyleSelection(
  selection: BalanceSelection,
  axisId: StyleAxisId,
  side: StyleSide | null,
): BalanceSelection {
  const order = STYLE_AXES.map((axis) => axis.id);
  const index = order.indexOf(axisId);
  const styles: Partial<Record<StyleAxisId, StyleSide | null>> = {};
  for (let i = 0; i <= index; i += 1) {
    const id = order[i];
    if (id === axisId) styles[id] = side;
    else if (id in selection.styles) styles[id] = selection.styles[id];
  }
  return { ...selection, styles, priceTier: null };
}

/** 3단계 가격대 선택 */
export function applyPriceSelection(
  selection: BalanceSelection,
  priceTier: PriceTier,
): BalanceSelection {
  return { ...selection, priceTier };
}

/** 직전 단계로 되돌리기 */
export function goBackBalance(selection: BalanceSelection): BalanceSelection {
  if (selection.priceTier !== null) {
    return { ...selection, priceTier: null };
  }
  const decided = STYLE_AXES.filter((axis) => axis.id in selection.styles).map((axis) => axis.id);
  if (decided.length > 0) {
    const styles = { ...selection.styles };
    delete styles[decided[decided.length - 1]];
    return { ...selection, styles, priceTier: null };
  }
  if (selection.frameDecided) {
    return { ...selection, frameDecided: false, frame: null };
  }
  return selection;
}

/** 현재 선택 상태로 1~3단계 흐름을 계산합니다. */
export function evaluateBalanceFlow<T extends PlaceForBalance>(
  places: T[],
  selection: BalanceSelection,
): BalanceFlow<T> {
  const frameCounts = availableBigFrames(places);
  const framePlaces = filterPlacesByFrame(places, selection.frame);

  let current = framePlaces;
  let currentAxis: AxisStep<T> | null = null;
  let stage: BalanceStage = 'frame';

  if (selection.frameDecided) {
    stage = 'style';
    for (const axis of STYLE_AXES) {
      const hasChoice = Object.prototype.hasOwnProperty.call(selection.styles, axis.id);
      if (hasChoice) {
        current = applyStyleChoice(current, axis, selection.styles[axis.id] ?? null);
        continue;
      }
      const counts = evaluateStyleAxis(current, axis);
      if (counts.left.length > 0 && counts.right.length > 0) {
        currentAxis = { axis, counts };
        break;
      }
      // 양쪽이 모두 존재하지 않는 축은 자동으로 건너뜁니다.
    }

    if (currentAxis === null) {
      const hasKnownPrice = current.some((place) => place.price !== null);
      if (selection.priceTier !== null) {
        const priceEval = applyPriceTier(current, selection.priceTier);
        return {
          stage: 'result',
          framePlaces,
          currentPlaces: priceEval.list,
          frameCounts,
          currentAxis: null,
          finalPlaces: priceEval.list,
          excludedUnknownPriceCount: priceEval.excludedUnknownPriceCount,
          skippedPriceFilter: priceEval.skippedPriceFilter,
          priceApplied: !priceEval.skippedPriceFilter,
          priceCounts: countPriceTiers(current),
        };
      }
      if (current.length > 0 && !hasKnownPrice) {
        // 전원 가격 정보 없음 → 3단계를 건너뛰고 바로 결과로
        return {
          stage: 'result',
          framePlaces,
          currentPlaces: current,
          frameCounts,
          currentAxis: null,
          finalPlaces: current,
          excludedUnknownPriceCount: 0,
          skippedPriceFilter: true,
          priceApplied: false,
          priceCounts: countPriceTiers(current),
        };
      }
      stage = 'price';
    }
  }

  const priceCounts = countPriceTiers(current);
  return {
    stage,
    framePlaces,
    currentPlaces: current,
    frameCounts,
    currentAxis,
    finalPlaces: [],
    excludedUnknownPriceCount: 0,
    skippedPriceFilter: false,
    priceApplied: false,
    priceCounts,
  };
}

function countPriceTiers<T extends { price: number | null }>(
  places: T[],
): { under10k: number; over10k: number; unknown: number } {
  let under10k = 0;
  let over10k = 0;
  let unknown = 0;
  for (const place of places) {
    if (place.price === null) unknown += 1;
    else if (place.price <= 10000) under10k += 1;
    else over10k += 1;
  }
  return { under10k, over10k, unknown };
}
