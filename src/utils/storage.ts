import type { Category, Restaurant } from '../types';
import {
  LAST_KNOWN_LOCATION_KEY,
  parseLastKnownLocation,
  type LastKnownLocation,
} from './location';

const KEEP_STORAGE_KEY = 'what_to_eat_keep_ids_v1';
export const KEEP_SNAPSHOTS_STORAGE_KEY = 'what_to_eat_keep_snapshots_v1';
const CUSTOM_CATEGORIES_STORAGE_KEY = 'what_to_eat_custom_categories_v1';
const LOCATION_DECISION_KEY = 'what_to_eat_location_decision_v1';

export type KeepSnapshots = Record<string, Restaurant>;

export type LocationDecision = 'agreed' | 'declined' | null;

/** v1.1.3 이하에서 저장된 KEEP 스냅샷의 예전 대표 메뉴 자리표시자 (불러올 때 null로 정규화) */
const LEGACY_MENU_UNKNOWN = '메뉴 미확인';

export function loadKeepIds(): string[] {
  try {
    const raw = localStorage.getItem(KEEP_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

export function saveKeepIds(ids: string[]): void {
  try {
    localStorage.setItem(KEEP_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // 저장 공간 제한 등 예외 시 앱 흐름 유지
  }
}

function isRestaurantSnapshot(value: unknown): value is Restaurant {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.foodCategory === 'string' &&
    (item.signatureMenu === null || typeof item.signatureMenu === 'string') &&
    (item.price === null || typeof item.price === 'number') &&
    (item.priceNote === null || typeof item.priceNote === 'string') &&
    (item.menuItems === null || Array.isArray(item.menuItems)) &&
    (item.openHours === null || typeof item.openHours === 'string') &&
    typeof item.address === 'string' &&
    typeof item.lat === 'number' &&
    typeof item.lng === 'number' &&
    typeof item.description === 'string' &&
    Array.isArray(item.tags) &&
    typeof item.emoji === 'string' &&
    typeof item.gradientClass === 'string' &&
    (item.brothType === 'soup' || item.brothType === 'grill_stir') &&
    (item.stapleType === 'rice' || item.stapleType === 'noodle_bread') &&
    (item.imageUrl === null || typeof item.imageUrl === 'string') &&
    (item.kakaoPlaceUrl === undefined ||
      item.kakaoPlaceUrl === null ||
      typeof item.kakaoPlaceUrl === 'string')
  );
}

/**
 * KEEP한 식당의 Restaurant 스냅샷 맵을 불러옵니다.
 * 기존 keptIds(what_to_eat_keep_ids_v1)와 별도 키로 저장해 하위 호환을 유지합니다.
 */
export function loadKeepSnapshots(): KeepSnapshots {
  try {
    const raw = localStorage.getItem(KEEP_SNAPSHOTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};

    const snapshots: KeepSnapshots = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (isRestaurantSnapshot(value) && value.id === key) {
        snapshots[key] =
          value.signatureMenu === LEGACY_MENU_UNKNOWN
            ? { ...value, signatureMenu: null }
            : value;
      }
    }
    return snapshots;
  } catch {
    return {};
  }
}

export function saveKeepSnapshots(snapshots: KeepSnapshots): void {
  try {
    localStorage.setItem(KEEP_SNAPSHOTS_STORAGE_KEY, JSON.stringify(snapshots));
  } catch {
    // 저장 공간 제한 등 예외 시 앱 흐름 유지
  }
}

/** 거리 계산 필드를 뺀 순수 Restaurant 스냅샷을 만듭니다. */
export function createRestaurantSnapshot(restaurant: Restaurant): Restaurant {
  return {
    id: restaurant.id,
    name: restaurant.name,
    foodCategory: restaurant.foodCategory,
    signatureMenu: restaurant.signatureMenu,
    price: restaurant.price,
    priceNote: restaurant.priceNote,
    menuItems: restaurant.menuItems ? [...restaurant.menuItems] : null,
    openHours: restaurant.openHours,
    address: restaurant.address,
    lat: restaurant.lat,
    lng: restaurant.lng,
    description: restaurant.description,
    tags: [...restaurant.tags],
    emoji: restaurant.emoji,
    gradientClass: restaurant.gradientClass,
    brothType: restaurant.brothType,
    stapleType: restaurant.stapleType,
    imageUrl: restaurant.imageUrl,
    kakaoPlaceUrl: restaurant.kakaoPlaceUrl ?? null,
  };
}

/**
 * 현재 API/샘플 목록에 없는 KEEP 식당을 저장된 스냅샷으로 복원해 합칩니다.
 * 현재 목록에 이미 있는 식당은 최신 정보를 유지합니다.
 */
export function mergeKeptSnapshots(
  current: Restaurant[],
  keptIds: string[],
  snapshots: KeepSnapshots,
): Restaurant[] {
  const currentIds = new Set(current.map((item) => item.id));
  const restored = keptIds
    .filter((id) => !currentIds.has(id))
    .map((id) => snapshots[id])
    .filter((item): item is Restaurant => Boolean(item));
  return [...current, ...restored];
}

export function loadCustomCategories(): Category[] {
  try {
    const raw = localStorage.getItem(CUSTOM_CATEGORIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Category =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as Category).id === 'string' &&
        typeof (item as Category).label === 'string' &&
        Array.isArray((item as Category).keywords),
    );
  } catch {
    return [];
  }
}

export function saveCustomCategories(categories: Category[]): void {
  try {
    localStorage.setItem(CUSTOM_CATEGORIES_STORAGE_KEY, JSON.stringify(categories));
  } catch {
    // 저장 공간 제한 등 예외 시 앱 흐름 유지
  }
}

export function loadLocationDecision(): LocationDecision {
  try {
    const value = localStorage.getItem(LOCATION_DECISION_KEY);
    if (value === 'agreed' || value === 'declined') {
      return value;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLocationDecision(decision: Exclude<LocationDecision, null>): void {
  try {
    localStorage.setItem(LOCATION_DECISION_KEY, decision);
  } catch {
    // 저장 공간 제한 등 예외 시 앱 흐름 유지
  }
}

/**
 * 최근 GPS로 성공한 좌표·지역명을 불러옵니다.
 * 값이 없거나 형식이 깨졌으면 null을 돌려줍니다.
 */
export function loadLastKnownLocation(): LastKnownLocation | null {
  try {
    return parseLastKnownLocation(localStorage.getItem(LAST_KNOWN_LOCATION_KEY));
  } catch {
    return null;
  }
}

/** 최근 GPS로 성공한 좌표·지역명을 저장합니다. (`what_to_eat_last_location_v1`) */
export function saveLastKnownLocation(location: LastKnownLocation): void {
  try {
    localStorage.setItem(LAST_KNOWN_LOCATION_KEY, JSON.stringify(location));
  } catch {
    // 저장 공간 제한 등 예외 시 앱 흐름 유지
  }
}
