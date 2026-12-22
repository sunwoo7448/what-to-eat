export type TabId = 'home' | 'reels' | 'game';

export type WalkRadius = 700 | 1400 | 2000;

export interface Coordinates {
  lat: number;
  lng: number;
}

export type LocationStatus = 'idle' | 'granted' | 'fallback';

/** 위치 기준의 출처 — locating(확인 중) · gps(현재 위치) · lastKnown(최근 위치) · default(기본 의정부역) · manual(사용자가 직접 선택) */
export type LocationSource = 'locating' | 'gps' | 'lastKnown' | 'default' | 'manual';

export interface LocationState {
  coords: Coordinates;
  status: LocationStatus;
  source: LocationSource;
  label: string;
  isLoading: boolean;
  errorMessage: string | null;
  /** 위치 배지 아래에 은은하게 표시하는 1줄 안내(예: 최근 위치 기준 · 위치 변경 가능) */
  notice: string | null;
}

export type BrothType = 'soup' | 'grill_stir';
export type StapleType = 'rice' | 'noodle_bread';
export type PriceTier = 'under_10k' | 'over_10k';

export interface Restaurant {
  id: string;
  name: string;
  foodCategory: string;
  /** 카카오 API에는 대표 메뉴 정보가 없어 null로 둡니다. */
  signatureMenu: string | null;
  price: number | null;
  priceNote: string | null;
  menuItems: string[] | null;
  openHours: string | null;
  address: string;
  lat: number;
  lng: number;
  description: string;
  tags: string[];
  emoji: string;
  gradientClass: string;
  brothType: BrothType;
  stapleType: StapleType;
  imageUrl: string | null;
  /** 카카오 로컬 API 연동 시 확보되는 카카오맵 장소 URL (샘플 데이터에는 없음) */
  kakaoPlaceUrl?: string | null;
}

export interface RestaurantWithDistance extends Restaurant {
  distanceMeters: number;
  walkMinutes: number;
}

export interface Category {
  id: string;
  label: string;
  keywords: string[];
  isCustom: boolean;
}

export interface FilterState {
  radius: WalkRadius;
  categoryId: string;
}

export interface BalanceChoice {
  broth: BrothType | null;
  staple: StapleType | null;
  priceTier: PriceTier | null;
}
