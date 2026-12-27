import { SAMPLE_RESTAURANTS } from '../data/restaurants';
import type {
  BrothType,
  Coordinates,
  PlaceSearchResult,
  Restaurant,
  StapleType,
  WalkRadius,
} from '../types';
import { calculateDistanceMeters } from './distance';
import { parseRegionNameFromCoord2RegionCode } from './location';

export interface FetchRestaurantsParams {
  origin: Coordinates;
  radius: WalkRadius;
}

export interface RestaurantDataSource {
  source: 'sample' | 'kakao';
  restaurants: Restaurant[];
  /** 카카오 API 호출이 실패해 샘플 데이터로 대체된 경우 짧은 사유 */
  fallbackReason?: string | null;
}

const KAKAO_CATEGORY_SEARCH_URL = 'https://dapi.kakao.com/v2/local/search/category.json';
const KAKAO_KEYWORD_SEARCH_URL = 'https://dapi.kakao.com/v2/local/search/keyword.json';
const KAKAO_ADDRESS_SEARCH_URL = 'https://dapi.kakao.com/v2/local/search/address.json';
const KAKAO_REGION_CODE_URL = 'https://dapi.kakao.com/v2/local/geo/coord2regioncode.json';
const KAKAO_CATEGORY_GROUP_CODE = 'FD6';
const KAKAO_MAX_PAGES = 3;
const KAKAO_RING_MAX_PAGES = 2;
const KAKAO_PAGE_SIZE = 15;
/** 다중 포인트 검색 시 동시에 호출하는 포인트 수(한 배치 = 3개 포인트, 배치끼리는 순차 실행) */
export const SEARCH_POINT_BATCH_SIZE = 3;
/** 위도 1도당 거리(m). 경도는 위도에 따라 `111320 * cos(lat)`로 보정합니다. */
const METERS_PER_LAT_DEGREE = 111320;
/** 20분(1.4km) 링 포인트: 중심에서 750m 떨어진 동·서·남·북 4점, 각 반경 750m */
const RING_OFFSET_1400 = 750;
const RING_SEARCH_RADIUS_1400 = 750;
/** 30분(2.0km) 링 포인트: 중심에서 1150m 떨어진 8방 8점, 각 반경 900m */
const RING_OFFSET_2000 = 1150;
const RING_SEARCH_RADIUS_2000 = 900;
const KAKAO_TIMEOUT_MS = 8000;
const KAKAO_CACHE_TTL_MS = 5 * 60 * 1000;
const KAKAO_PLACE_SEARCH_SIZE = 8;

interface KakaoCategoryDocument {
  id: string;
  place_name: string;
  category_name: string;
  road_address_name: string;
  address_name: string;
  y: string;
  x: string;
  place_url: string;
}

interface KakaoCategoryResponse {
  documents: KakaoCategoryDocument[];
  meta?: {
    is_end?: boolean;
  };
}

interface KakaoCacheEntry {
  expiresAt: number;
  restaurants: Restaurant[];
}

class KakaoApiError extends Error {
  reason: string;

  constructor(reason: string) {
    super(reason);
    this.name = 'KakaoApiError';
    this.reason = reason;
  }
}

const kakaoCache = new Map<string, KakaoCacheEntry>();

/** 테스트에서 캐시 상태를 초기화할 때 사용합니다. */
export function clearKakaoRestaurantCache(): void {
  kakaoCache.clear();
}

/** .env.example 등에 들어가는 예시·자리표시자 문자열 판별용 패턴 */
const KAKAO_KEY_PLACEHOLDER_PATTERNS: RegExp[] = [
  /^your[_-]/i, // your_kakao_rest_api_key_here
  /placeholder/i,
  /example/i,
  /^change[_-]?me$/i,
  /^발급받은/,
];

/**
 * 값이 비어 있거나 예시(.env.example) 값인지 확인합니다.
 * 실제 카카오 REST API 키는 영숫자 32자리이므로 예시 문자열과 겹치지 않습니다.
 */
export function isKakaoKeyPlaceholder(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.includes('<') || trimmed.includes('>')) return true;
  return KAKAO_KEY_PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/**
 * 환경변수에서 카카오 REST API 키를 읽습니다.
 * - 앞뒤 공백·줄바꿈은 `.trim()`으로 제거합니다.
 * - 비어 있거나 `.env.example`의 예시 값(`your_kakao_rest_api_key_here` 등)이면
 *   '키 없음'과 동일하게 빈 문자열을 돌려줘 샘플 데이터로 안전하게 대체합니다.
 * - 보안: 읽은 키 값은 console.log/console.error, 오류 메시지, fallbackReason 어디에도 노출하지 않습니다.
 */
function getKakaoRestApiKey(): string {
  const env = import.meta.env as Record<string, string | undefined> | undefined;
  const key = (env?.VITE_KAKAO_REST_API_KEY ?? '').trim();
  if (isKakaoKeyPlaceholder(key)) return '';
  return key;
}

/** 소수점 3자리로 반올림한 좌표 + 반경을 캐시 키로 사용합니다. */
export function buildKakaoCacheKey(origin: Coordinates, radius: WalkRadius): string {
  const roundedLat = origin.lat.toFixed(3);
  const roundedLng = origin.lng.toFixed(3);
  return `${roundedLat},${roundedLng},${radius}`;
}

interface ClassificationRule {
  keywords: string[];
  emoji: string;
  gradientClass: string;
  brothType: BrothType;
  stapleType: StapleType;
  tags: string[];
}

/**
 * 카카오 category_name(예: "음식점 > 한식 > 국밥")과 place_name 키워드로
 * 화면 표시용 분류·이모지·그라데이션·밸런스 타입을 추정합니다.
 * 가격·영업시간·메뉴처럼 API가 제공하지 않는 정보는 이 함수에서 만들지 않습니다.
 */
const CLASSIFICATION_RULES: ClassificationRule[] = [
  {
    keywords: ['마라'],
    emoji: '🌶️',
    gradientClass: 'from-red-600 via-rose-600 to-pink-500',
    brothType: 'soup',
    stapleType: 'noodle_bread',
    tags: ['매콤한', '면/파스타', '혼밥'],
  },
  {
    keywords: ['닭발', '불닭'],
    emoji: '🍗',
    gradientClass: 'from-rose-700 via-red-700 to-zinc-800',
    brothType: 'grill_stir',
    stapleType: 'rice',
    tags: ['매콤한', '야식/회식'],
  },
  {
    keywords: ['부대찌개', '김치찌개', '순두부', '된장찌개', '찌개', '전골'],
    emoji: '🍲',
    gradientClass: 'from-rose-500 via-orange-500 to-amber-500',
    brothType: 'soup',
    stapleType: 'rice',
    tags: ['해장', '혼밥'],
  },
  {
    keywords: ['국밥', '순대국', '해장국', '감자탕', '설렁탕', '곰탕', '추어탕', '육개장', '갈비탕', '삼계탕'],
    emoji: '🥣',
    gradientClass: 'from-stone-600 via-amber-700 to-orange-600',
    brothType: 'soup',
    stapleType: 'rice',
    tags: ['해장', '혼밥'],
  },
  {
    keywords: ['짬뽕'],
    emoji: '🦐',
    gradientClass: 'from-red-500 via-orange-500 to-yellow-500',
    brothType: 'soup',
    stapleType: 'noodle_bread',
    tags: ['해장', '매콤한', '면/파스타'],
  },
  {
    keywords: ['라멘'],
    emoji: '🍥',
    gradientClass: 'from-orange-500 via-amber-600 to-yellow-600',
    brothType: 'soup',
    stapleType: 'noodle_bread',
    tags: ['면/파스타', '혼밥', '해장'],
  },
  {
    keywords: ['파스타', '스파게티', '리조또'],
    emoji: '🍝',
    gradientClass: 'from-violet-500 via-fuchsia-500 to-rose-400',
    brothType: 'grill_stir',
    stapleType: 'noodle_bread',
    tags: ['데이트', '면/파스타'],
  },
  {
    keywords: ['칼국수', '칼제비', '수제비', '국수', '우동', '냉면', '막국수', '소바', '메밀', '라면', '쌀국수'],
    emoji: '🍜',
    gradientClass: 'from-amber-500 via-yellow-500 to-orange-400',
    brothType: 'soup',
    stapleType: 'noodle_bread',
    tags: ['면/파스타', '혼밥', '해장'],
  },
  {
    keywords: ['초밥', '스시', '사시미', '숙성회', '물회', '육회', '연어', '참치', '해산물', '조개'],
    emoji: '🍣',
    gradientClass: 'from-sky-500 via-cyan-500 to-teal-500',
    brothType: 'grill_stir',
    stapleType: 'rice',
    tags: ['회/초밥', '데이트'],
  },
  {
    keywords: ['돈가스', '돈까스', '가츠'],
    emoji: '🍱',
    gradientClass: 'from-amber-400 via-orange-500 to-amber-600',
    brothType: 'grill_stir',
    stapleType: 'rice',
    tags: ['혼밥', '고기/구이'],
  },
  {
    keywords: ['덮밥', '카레', '규동'],
    emoji: '🍛',
    gradientClass: 'from-amber-500 via-orange-500 to-yellow-500',
    brothType: 'grill_stir',
    stapleType: 'rice',
    tags: ['혼밥'],
  },
  {
    keywords: ['버거', '햄버거'],
    emoji: '🍔',
    gradientClass: 'from-amber-500 via-orange-600 to-red-500',
    brothType: 'grill_stir',
    stapleType: 'noodle_bread',
    tags: ['데이트', '혼밥'],
  },
  {
    keywords: ['피자'],
    emoji: '🍕',
    gradientClass: 'from-orange-500 via-red-500 to-rose-500',
    brothType: 'grill_stir',
    stapleType: 'noodle_bread',
    tags: ['데이트', '야식/회식'],
  },
  {
    keywords: ['치킨', '후라이드', '닭강정'],
    emoji: '🍗',
    gradientClass: 'from-amber-500 via-orange-600 to-rose-500',
    brothType: 'grill_stir',
    stapleType: 'rice',
    tags: ['야식/회식'],
  },
  {
    keywords: ['고기', '구이', '삼겹', '갈비', '숯불', '정육', '육류', '곱창', '막창', '족발', '보쌈', '닭갈비'],
    emoji: '🥩',
    gradientClass: 'from-zinc-700 via-red-700 to-orange-600',
    brothType: 'grill_stir',
    stapleType: 'rice',
    tags: ['고기/구이', '야식/회식'],
  },
  {
    keywords: ['중식', '짜장', '탕수육', '만두', '딤섬', '우육면'],
    emoji: '🥟',
    gradientClass: 'from-red-500 via-orange-500 to-yellow-500',
    brothType: 'grill_stir',
    stapleType: 'noodle_bread',
    tags: ['혼밥'],
  },
  {
    keywords: ['분식', '떡볶이', '김밥', '어묵', '튀김'],
    emoji: '🍢',
    gradientClass: 'from-amber-500 via-yellow-500 to-orange-400',
    brothType: 'grill_stir',
    stapleType: 'noodle_bread',
    tags: ['가성비', '혼밥'],
  },
  {
    keywords: ['포차', '주점', '호프', '술집', '이자카야', '야식', '펍'],
    emoji: '🏮',
    gradientClass: 'from-rose-700 via-red-700 to-zinc-800',
    brothType: 'grill_stir',
    stapleType: 'rice',
    tags: ['야식/회식'],
  },
  {
    keywords: ['카페', '디저트', '베이커리', '브런치', '토스트', '도넛', '케이크', '와플', '아이스크림', '커피'],
    emoji: '🥐',
    gradientClass: 'from-lime-500 via-emerald-500 to-teal-500',
    brothType: 'grill_stir',
    stapleType: 'noodle_bread',
    tags: ['데이트'],
  },
  {
    keywords: ['샐러드', '포케', '비건', '채식'],
    emoji: '🥗',
    gradientClass: 'from-emerald-500 via-green-500 to-teal-500',
    brothType: 'grill_stir',
    stapleType: 'rice',
    tags: ['데이트'],
  },
  {
    keywords: ['한식', '백반', '정식', '가정식', '쌈밥', '비빔밥'],
    emoji: '🍚',
    gradientClass: 'from-amber-500 via-orange-500 to-yellow-500',
    brothType: 'grill_stir',
    stapleType: 'rice',
    tags: ['혼밥'],
  },
  {
    keywords: ['일식'],
    emoji: '🍱',
    gradientClass: 'from-amber-400 via-orange-500 to-amber-600',
    brothType: 'grill_stir',
    stapleType: 'rice',
    tags: ['혼밥'],
  },
  {
    keywords: ['양식'],
    emoji: '🍽️',
    gradientClass: 'from-violet-500 via-fuchsia-500 to-rose-400',
    brothType: 'grill_stir',
    stapleType: 'noodle_bread',
    tags: ['데이트'],
  },
];

const DEFAULT_CLASSIFICATION: ClassificationRule = {
  keywords: [],
  emoji: '🍽️',
  gradientClass: 'from-orange-500 via-amber-500 to-yellow-500',
  brothType: 'grill_stir',
  stapleType: 'rice',
  tags: [],
};

function inferTags(ruleTags: string[], searchableText: string): string[] {
  const tags = [...ruleTags];
  const spicyKeywords = ['매운', '매콤', '얼큰', '칼칼', '불맛', '불닭', '닭발'];
  if (spicyKeywords.some((keyword) => searchableText.includes(keyword)) && !tags.includes('매콤한')) {
    tags.push('매콤한');
  }
  return tags;
}

/** 카카오 category_name 경로를 화면 표시용 짧은 분류명으로 바꿉니다. */
export function formatKakaoFoodCategory(categoryName: string): string {
  const parts = categoryName
    .split('>')
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && part !== '음식점' && part !== '외식');
  if (parts.length === 0) return '음식점';
  return parts.slice(-2).join(' · ');
}

/**
 * 카카오 로컬 API 문서 1건을 앱의 Restaurant 타입으로 변환합니다.
 * 카카오 응답에는 가격·영업시간·메뉴가 없으므로 해당 값은 항상 null로 둡니다.
 */
export function mapKakaoDocumentToRestaurant(doc: KakaoCategoryDocument): Restaurant {
  const name = doc.place_name ?? '';
  const categoryName = doc.category_name ?? '';
  const searchableText = `${categoryName} ${name}`.toLowerCase();
  const rule = CLASSIFICATION_RULES.find((candidate) =>
    candidate.keywords.some((keyword) => searchableText.includes(keyword)),
  ) ?? DEFAULT_CLASSIFICATION;
  const foodCategory = formatKakaoFoodCategory(categoryName);

  return {
    id: `kakao_${doc.id}`,
    name,
    foodCategory,
    signatureMenu: null,
    price: null,
    priceNote: null,
    menuItems: null,
    openHours: null,
    address: doc.road_address_name || doc.address_name || '',
    lat: Number(doc.y),
    lng: Number(doc.x),
    description: '네이버 지도에서 메뉴·가격·영업시간 확인',
    tags: inferTags(rule.tags, searchableText),
    emoji: rule.emoji,
    gradientClass: rule.gradientClass,
    brothType: rule.brothType,
    stapleType: rule.stapleType,
    imageUrl: null,
    kakaoPlaceUrl: doc.place_url || null,
  };
}

function toHttpErrorReason(status: number): string {
  if (status === 401 || status === 403) return `인증 오류(${status})`;
  if (status === 429) return '호출 한도 초과(429)';
  return `HTTP 오류(${status})`;
}

async function fetchKakaoCategoryPage(
  apiKey: string,
  center: Coordinates,
  radius: number,
  page: number,
): Promise<KakaoCategoryResponse> {
  const searchParams = new URLSearchParams({
    category_group_code: KAKAO_CATEGORY_GROUP_CODE,
    x: String(center.lng),
    y: String(center.lat),
    radius: String(radius),
    size: String(KAKAO_PAGE_SIZE),
    page: String(page),
    sort: 'distance',
  });
  const url = `${KAKAO_CATEGORY_SEARCH_URL}?${searchParams.toString()}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), KAKAO_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'GET',
      // 보안: Authorization 헤더에는 API 키가 들어가므로 요청 URL·헤더·키를 로그나 오류 메시지에 남기지 않습니다.
      headers: {
        Authorization: `KakaoAK ${apiKey}`,
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new KakaoApiError(toHttpErrorReason(response.status));
    }

    const data = (await response.json()) as KakaoCategoryResponse;
    if (!data || !Array.isArray(data.documents)) {
      throw new KakaoApiError('응답 형식 오류');
    }
    return data;
  } catch (error) {
    // 보안: 원본 오류에는 요청 URL/헤더가 섞일 수 있으므로 그대로 노출하지 않고
    // 키·Authorization 헤더가 없는 고정 사유 문자열만 KakaoApiError로 변환합니다.
    if (error instanceof KakaoApiError) throw error;
    if ((error as { name?: string } | null)?.name === 'AbortError') {
      throw new KakaoApiError('응답 시간 초과');
    }
    throw new KakaoApiError('네트워크 오류');
  } finally {
    clearTimeout(timeoutId);
  }
}

/** 링/다중 포인트 검색 1개 지점 */
export interface SearchPoint {
  /** 지점 구분 키: center · n · ne · e · se · s · sw · w · nw */
  key: string;
  lat: number;
  lng: number;
  /** 이 지점에서 카카오 반경 검색에 넘기는 반경(m) */
  searchRadius: number;
  /** 이 지점에서 조회할 최대 페이지 수 */
  maxPages: number;
}

interface CompassDirection {
  key: string;
  /** 북쪽 0° 기준 시계 방향 각도(도) */
  angleDeg: number;
}

const FOUR_DIRECTIONS: CompassDirection[] = [
  { key: 'n', angleDeg: 0 },
  { key: 'e', angleDeg: 90 },
  { key: 's', angleDeg: 180 },
  { key: 'w', angleDeg: 270 },
];

const EIGHT_DIRECTIONS: CompassDirection[] = [
  { key: 'n', angleDeg: 0 },
  { key: 'ne', angleDeg: 45 },
  { key: 'e', angleDeg: 90 },
  { key: 'se', angleDeg: 135 },
  { key: 's', angleDeg: 180 },
  { key: 'sw', angleDeg: 225 },
  { key: 'w', angleDeg: 270 },
  { key: 'nw', angleDeg: 315 },
];

/**
 * 중심 좌표에서 북쪽(위도)으로 `northMeters`, 동쪽(경도)으로 `eastMeters` 이동한 좌표.
 * - 위도 1m ≈ 1 / 111320도
 * - 경도 1m ≈ 1 / (111320 * cos(lat * π / 180))도
 */
export function offsetCoordinatesMeters(
  origin: Coordinates,
  northMeters: number,
  eastMeters: number,
): Coordinates {
  const latDelta = northMeters / METERS_PER_LAT_DEGREE;
  const cosLat = Math.cos((origin.lat * Math.PI) / 180);
  const metersPerLngDegree = METERS_PER_LAT_DEGREE * Math.max(Math.abs(cosLat), 1e-6);
  const lngDelta = eastMeters / metersPerLngDegree;
  return { lat: origin.lat + latDelta, lng: origin.lng + lngDelta };
}

function buildRingPoint(
  origin: Coordinates,
  direction: CompassDirection,
  offsetMeters: number,
  searchRadius: number,
): SearchPoint {
  const radians = (direction.angleDeg * Math.PI) / 180;
  const northMeters = offsetMeters * Math.cos(radians);
  const eastMeters = offsetMeters * Math.sin(radians);
  const coords = offsetCoordinatesMeters(origin, northMeters, eastMeters);
  return {
    key: direction.key,
    lat: coords.lat,
    lng: coords.lng,
    searchRadius,
    maxPages: KAKAO_RING_MAX_PAGES,
  };
}

/**
 * 도보 반경별로 조회할 카카오 FD6 반경 검색 포인트를 만듭니다.
 * 카카오 카테고리 검색은 한 지점에서 최대 45건(15건 × 3페이지)까지만 돌려주므로,
 * 큰 반경에서는 중심 1점만으로는 주변 가게가 45건에서 잘립니다. 링(ring) 포인트를 더해
 * 서로 다른 영역의 결과를 합치고, 마지막에 중심 기준 반경 필터로 경계 밖을 걸러 냅니다.
 * - 10분(700m): 중심 1점(searchRadius 700, maxPages 3) → 최대 45곳
 * - 20분(1400m): 중심(searchRadius 1400, maxPages 3) + 동·서·남·북 4점
 *   (중심에서 750m, searchRadius 750, maxPages 2) → 총 5점
 * - 30분(2000m): 중심(searchRadius 2000, maxPages 3) + 8방(북·북동·동·남동·남·남서·서·북서) 8점
 *   (중심에서 1150m, searchRadius 900, maxPages 2) → 총 9점
 * 순수 함수로 동작하며(같은 입력 → 같은 결과) 좌표·반경만 계산합니다.
 */
export function buildSearchPoints(origin: Coordinates, radius: WalkRadius): SearchPoint[] {
  const center: SearchPoint = {
    key: 'center',
    lat: origin.lat,
    lng: origin.lng,
    searchRadius: radius,
    maxPages: KAKAO_MAX_PAGES,
  };

  if (radius === 1400) {
    return [
      center,
      ...FOUR_DIRECTIONS.map((direction) =>
        buildRingPoint(origin, direction, RING_OFFSET_1400, RING_SEARCH_RADIUS_1400),
      ),
    ];
  }

  if (radius === 2000) {
    return [
      center,
      ...EIGHT_DIRECTIONS.map((direction) =>
        buildRingPoint(origin, direction, RING_OFFSET_2000, RING_SEARCH_RADIUS_2000),
      ),
    ];
  }

  // 10분(700m) 등: 중심 1점만 조회
  return [center];
}

/** 한 포인트에서 최대 maxPages까지 이어서 조회해 문서를 모읍니다. */
async function fetchKakaoCategoryPoint(
  apiKey: string,
  point: SearchPoint,
): Promise<KakaoCategoryDocument[]> {
  const documents: KakaoCategoryDocument[] = [];
  for (let page = 1; page <= point.maxPages; page += 1) {
    const data = await fetchKakaoCategoryPage(
      apiKey,
      { lat: point.lat, lng: point.lng },
      point.searchRadius,
      page,
    );
    for (const doc of data.documents) {
      documents.push(doc);
    }
    if (data.meta?.is_end === true || data.documents.length === 0) {
      break;
    }
  }
  return documents;
}

interface KakaoKeywordDocument {
  id?: unknown;
  place_name?: unknown;
  category_group_name?: unknown;
  road_address_name?: unknown;
  address_name?: unknown;
  x?: unknown;
  y?: unknown;
}

interface KakaoAddressDocument {
  address_name?: unknown;
  road_address_name?: unknown;
  x?: unknown;
  y?: unknown;
}

export interface PlaceSearchOutcome {
  results: PlaceSearchResult[];
  /** 실패 시 고정 사유 문자열(API 키·요청 URL·헤더는 절대 포함하지 않음), 성공·결과 없음이면 null */
  errorReason: string | null;
}

function toCoordinate(rawX: unknown, rawY: unknown): Coordinates | null {
  if (typeof rawX !== 'string' && typeof rawX !== 'number') return null;
  if (typeof rawY !== 'string' && typeof rawY !== 'number') return null;
  const lat = Number(rawY);
  const lng = Number(rawX);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

function trimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * 카카오 로컬 키워드 검색(`/v2/local/search/keyword.json`) 응답을 PlaceSearchResult[]로 변환합니다.
 * - `id`: 카카오 장소 id, `name`: `place_name`, `address`: `road_address_name || address_name`,
 *   `coords`: `{ lat: Number(y), lng: Number(x) }`, `category`: `category_group_name || ''`
 * - 형식이 어긋난 문서·좌표는 조용히 건너뜁니다.
 */
export function parseKakaoKeywordResponse(data: unknown): PlaceSearchResult[] {
  if (typeof data !== 'object' || data === null) return [];
  const documents = (data as { documents?: unknown }).documents;
  if (!Array.isArray(documents)) return [];

  const results: PlaceSearchResult[] = [];
  for (const raw of documents) {
    if (typeof raw !== 'object' || raw === null) continue;
    const doc = raw as KakaoKeywordDocument;
    const name = trimmedString(doc.place_name);
    const coords = toCoordinate(doc.x, doc.y);
    if (!name || !coords) continue;
    const id = trimmedString(doc.id) || `place_${coords.lat.toFixed(5)}_${coords.lng.toFixed(5)}_${name}`;
    results.push({
      id,
      name,
      address: trimmedString(doc.road_address_name) || trimmedString(doc.address_name),
      coords,
      category: trimmedString(doc.category_group_name),
    });
  }
  return results;
}

/**
 * 카카오 로컬 주소 검색(`/v2/local/search/address.json`) 응답을 PlaceSearchResult[]로 변환합니다.
 * 키워드 검색 결과가 0건일 때 "창동로 123" 같은 도로명·지번 주소를 보조 조회하는 용도입니다.
 * - `name`: `road_address_name || address_name`, `address`: 지번 주소(`address_name`, 도로명과 같으면 빈 문자열)
 */
export function parseKakaoAddressResponse(data: unknown): PlaceSearchResult[] {
  if (typeof data !== 'object' || data === null) return [];
  const documents = (data as { documents?: unknown }).documents;
  if (!Array.isArray(documents)) return [];

  const results: PlaceSearchResult[] = [];
  const seen = new Set<string>();
  for (const raw of documents) {
    if (typeof raw !== 'object' || raw === null) continue;
    const doc = raw as KakaoAddressDocument;
    const jibeon = trimmedString(doc.address_name);
    const road = trimmedString(doc.road_address_name);
    const name = road || jibeon;
    const coords = toCoordinate(doc.x, doc.y);
    if (!name || !coords) continue;
    const id = `addr_${coords.lat.toFixed(5)}_${coords.lng.toFixed(5)}_${name}`;
    if (seen.has(id)) continue;
    seen.add(id);
    results.push({
      id,
      name,
      address: jibeon && jibeon !== name ? jibeon : '',
      coords,
      category: '',
    });
  }
  return results;
}

async function fetchKakaoJson(apiKey: string, url: string): Promise<unknown> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), KAKAO_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'GET',
      // 보안: Authorization 헤더에는 API 키가 들어가므로 요청 URL·헤더·키를 로그나 오류 메시지에 남기지 않습니다.
      headers: {
        Authorization: `KakaoAK ${apiKey}`,
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new KakaoApiError(toHttpErrorReason(response.status));
    }
    return await response.json();
  } catch (error) {
    // 보안: 원본 오류에는 요청 URL/헤더가 섞일 수 있으므로 고정 사유 문자열만 사용합니다.
    if (error instanceof KakaoApiError) throw error;
    if ((error as { name?: string } | null)?.name === 'AbortError') {
      throw new KakaoApiError('응답 시간 초과');
    }
    throw new KakaoApiError('네트워크 오류');
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * 지역·역·주소를 카카오 로컬 **키워드 검색**(`/v2/local/search/keyword.json`, size=8)으로 찾습니다.
 * - 키워드 결과가 0건이면 카카오 **주소 검색**(`/v2/local/search/address.json`)을 한 번 자동 보조 조회해
 *   "창동로 123" 같은 도로명·지번 주소도 찾을 수 있게 합니다.
 * - VITE_KAKAO_REST_API_KEY가 없거나 예시 값이면 요청 없이 빈 배열 + 'API 키 없음'.
 * - HTTP/네트워크/시간 초과(8초)/형식 오류 시에도 throw하지 않고 빈 배열 + 고정 사유 errorReason을 돌려줍니다.
 * - 보안: errorReason·반환값 어디에도 API 키·Authorization 헤더·요청 URL을 포함하지 않습니다.
 */
export async function searchLocationWithStatus(query: string): Promise<PlaceSearchOutcome> {
  const q = query.trim();
  if (!q) return { results: [], errorReason: null };

  const apiKey = getKakaoRestApiKey();
  if (!apiKey) return { results: [], errorReason: 'API 키 없음' };

  try {
    const keywordParams = new URLSearchParams({
      query: q,
      size: String(KAKAO_PLACE_SEARCH_SIZE),
    });
    const keywordData = await fetchKakaoJson(
      apiKey,
      `${KAKAO_KEYWORD_SEARCH_URL}?${keywordParams.toString()}`,
    );
    const keywordResults = parseKakaoKeywordResponse(keywordData);
    if (keywordResults.length > 0) {
      return { results: keywordResults, errorReason: null };
    }

    // 키워드 검색 결과가 없을 때만 주소 검색 1회 보조 조회
    const addressParams = new URLSearchParams({
      query: q,
      size: String(KAKAO_PLACE_SEARCH_SIZE),
    });
    const addressData = await fetchKakaoJson(
      apiKey,
      `${KAKAO_ADDRESS_SEARCH_URL}?${addressParams.toString()}`,
    );
    return { results: parseKakaoAddressResponse(addressData), errorReason: null };
  } catch (error) {
    return {
      results: [],
      errorReason: error instanceof KakaoApiError ? error.reason : '네트워크 오류',
    };
  }
}

/**
 * 지역·역·주소(예: 창동역, 홍대입구역, 성수동)를 카카오 로컬 키워드 검색으로 찾습니다.
 * 키워드 결과가 0건이면 주소 검색 API로 한 번 더 보조 조회합니다.
 * 오류 시 빈 배열을 돌려주며, 사유가 필요하면 `searchLocationWithStatus`를 사용합니다.
 */
export async function searchLocationByKeyword(query: string): Promise<PlaceSearchResult[]> {
  const outcome = await searchLocationWithStatus(query);
  return outcome.results;
}

/**
 * GPS 좌표를 카카오 좌표→행정구역 변환 API로 조회해 동 이름(예: "노원구 공릉동")을 돌려줍니다.
 * - VITE_KAKAO_REST_API_KEY가 없거나 예시 값이면 요청 없이 null(호출한 쪽은 "현재 위치"로 표시).
 * - HTTP·네트워크·시간 초과·형식 오류 시에도 null을 돌려줍니다(절대 throw하지 않음).
 * - 보안: 요청 URL·헤더·API 키를 로그나 반환값에 남기지 않습니다.
 */
export async function fetchRegionName(coords: Coordinates): Promise<string | null> {
  const apiKey = getKakaoRestApiKey();
  if (!apiKey) return null;

  const searchParams = new URLSearchParams({
    x: String(coords.lng),
    y: String(coords.lat),
  });
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), KAKAO_TIMEOUT_MS);

  try {
    const response = await fetch(`${KAKAO_REGION_CODE_URL}?${searchParams.toString()}`, {
      method: 'GET',
      headers: {
        Authorization: `KakaoAK ${apiKey}`,
      },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    return parseRegionNameFromCoord2RegionCode(data);
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * 주변 음식점을 불러옵니다.
 * - VITE_KAKAO_REST_API_KEY가 비어 있거나 예시 값(`your_kakao_rest_api_key_here` 등)이면
 *   즉시 샘플 데이터(source: 'sample')를 반환합니다.
 * - 키가 있으면 카카오 로컬 카테고리 검색(FD6)을 반경별 다중 포인트로 호출합니다.
 *   - 10분(700m): 중심 1점 (최대 3페이지)
 *   - 20분(1400m): 중심 + 동·서·남·북 4점 = 5점
 *   - 30분(2000m): 중심 + 8방 8점 = 9점
 *   - 포인트 3개씩 배치로 동시 요청 수를 제한하고 `Promise.allSettled`로 조회해
 *     일부 포인트가 실패해도 나머지 성공 결과를 그대로 사용합니다(모든 포인트 실패 시에만 샘플 대체).
 *   - `id` 기준 중복 제거 → 중심 기준 하버사인 거리 `radius` 이하만 통과 → 가까운 순 정렬.
 * - 같은 좌표(소수점 3자리 반올림) + 반경은 5분 동안 메모리 캐시합니다.
 * - 오류(네트워크·HTTP·401·429·시간 초과) 시 샘플 데이터로 대체하고 fallbackReason을 돌려줍니다.
 * - 보안: fallbackReason에는 고정 사유 문자열만 담으며 API 키·Authorization 헤더는 절대 포함하지 않습니다.
 */
export async function fetchNearbyRestaurants(
  params: FetchRestaurantsParams,
): Promise<RestaurantDataSource> {
  const apiKey = getKakaoRestApiKey();
  if (!apiKey) {
    return {
      source: 'sample',
      restaurants: SAMPLE_RESTAURANTS,
      fallbackReason: null,
    };
  }

  const cacheKey = buildKakaoCacheKey(params.origin, params.radius);
  const cached = kakaoCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      source: 'kakao',
      restaurants: cached.restaurants,
      fallbackReason: null,
    };
  }

  try {
    const points = buildSearchPoints(params.origin, params.radius);
    const collectedDocuments: KakaoCategoryDocument[] = [];
    let succeededPoints = 0;
    let firstFailureReason: string | null = null;

    // 동시 요청 수 제한: 포인트 3개씩 배치로 묶어 배치끼리는 순차 실행하고,
    // 배치 안에서는 Promise.allSettled로 병렬 조회합니다. 일부 포인트가 실패해도
    // 나머지 성공 결과는 그대로 사용합니다.
    for (let start = 0; start < points.length; start += SEARCH_POINT_BATCH_SIZE) {
      const batch = points.slice(start, start + SEARCH_POINT_BATCH_SIZE);
      const settled = await Promise.allSettled(
        batch.map((point) => fetchKakaoCategoryPoint(apiKey, point)),
      );
      for (const result of settled) {
        if (result.status === 'fulfilled') {
          succeededPoints += 1;
          collectedDocuments.push(...result.value);
        } else if (firstFailureReason === null) {
          const reason: unknown = result.reason;
          firstFailureReason = reason instanceof KakaoApiError ? reason.reason : '네트워크 오류';
        }
      }
    }

    // 모든 포인트가 실패한 경우에만 기존 fallback(샘플 데이터)으로 대체합니다.
    if (succeededPoints === 0) {
      throw new KakaoApiError(firstFailureReason ?? '네트워크 오류');
    }

    // id 기준 중복 제거 (링 포인트끼리 같은 가게가 겹쳐 내려올 수 있음)
    const uniqueById = new Map<string, Restaurant>();
    for (const doc of collectedDocuments) {
      const restaurant = mapKakaoDocumentToRestaurant(doc);
      if (!uniqueById.has(restaurant.id)) {
        uniqueById.set(restaurant.id, restaurant);
      }
    }

    // 중심 origin에서 실제 하버사인 거리가 radius 이하인 가게만 통과시켜
    // 링 포인트가 건져 온 경계 밖 식당이 섞이지 않게 차단하고, 가까운 순으로 정렬합니다.
    const restaurants = Array.from(uniqueById.values())
      .map((restaurant) => ({
        restaurant,
        distanceMeters: calculateDistanceMeters(params.origin, {
          lat: restaurant.lat,
          lng: restaurant.lng,
        }),
      }))
      .filter(
        ({ distanceMeters }) => Number.isFinite(distanceMeters) && distanceMeters <= params.radius,
      )
      .sort((a, b) => a.distanceMeters - b.distanceMeters)
      .map(({ restaurant }) => restaurant);

    kakaoCache.set(cacheKey, {
      expiresAt: Date.now() + KAKAO_CACHE_TTL_MS,
      restaurants,
    });

    return {
      source: 'kakao',
      restaurants,
      fallbackReason: null,
    };
  } catch (error) {
    // 보안: fallbackReason에는 고정 사유 문자열만 담습니다. API 키·Authorization 헤더는 절대 포함하지 않습니다.
    const fallbackReason = error instanceof KakaoApiError ? error.reason : '네트워크 오류';
    return {
      source: 'sample',
      restaurants: SAMPLE_RESTAURANTS,
      fallbackReason,
    };
  }
}
