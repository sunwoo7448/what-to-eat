export type TabId = 'home' | 'reels' | 'game';

export type WalkRadius = 700 | 1400 | 2000;

export interface Coordinates {
  lat: number;
  lng: number;
}

export type LocationStatus = 'idle' | 'granted' | 'fallback';

export interface LocationState {
  coords: Coordinates;
  status: LocationStatus;
  label: string;
  isLoading: boolean;
  errorMessage: string | null;
}

export type BrothType = 'soup' | 'grill_stir';
export type StapleType = 'rice' | 'noodle_bread';
export type PriceTier = 'under_10k' | 'over_10k';

export interface Restaurant {
  id: string;
  name: string;
  foodCategory: string;
  signatureMenu: string;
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
