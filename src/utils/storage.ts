import type { Category } from '../types';

const KEEP_STORAGE_KEY = 'what_to_eat_keep_ids_v1';
const CUSTOM_CATEGORIES_STORAGE_KEY = 'what_to_eat_custom_categories_v1';
const LOCATION_DECISION_KEY = 'what_to_eat_location_decision_v1';

export type LocationDecision = 'agreed' | 'declined' | null;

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
