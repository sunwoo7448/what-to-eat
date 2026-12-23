import type { Coordinates, LocationState } from '../types';
import { UIJEONGBU_STATION_COORDS } from './distance';

/** 최근 성공한 GPS 좌표·지역명을 저장하는 localStorage 키 */
export const LAST_KNOWN_LOCATION_KEY = 'what_to_eat_last_location_v1';

/** GPS 성공 시 지역명(동)을 얻지 못했을 때의 표시 문구 */
export const CURRENT_LOCATION_LABEL = '현재 위치';
/** 저장된 최근 위치도 없을 때의 마지막 기본 기준 표시 */
export const DEFAULT_LOCATION_LABEL = '의정부역 기준';
/** 최근에 저장된 위치로 대신 보여 줄 때의 은은한 안내 */
export const LAST_KNOWN_NOTICE = '최근 위치 기준 · 위치 변경 가능';
/** GPS 실패 + 저장된 위치 없음일 때의 안내 */
export const DEFAULT_FALLBACK_NOTICE = '현재 위치를 가져오지 못했어요. 역이나 동네를 검색해 보세요';
/** 최초 위치 확인 중 표시 문구 */
export const LOCATING_LABEL = '현재 위치를 찾는 중...';

/** navigator.geolocation.getCurrentPosition 옵션 (고정밀·8초 타임아웃·1분 캐시 허용) */
export const GEOLOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 8000,
  maximumAge: 60000,
};

export interface LastKnownLocation {
  lat: number;
  lng: number;
  label: string;
  savedAt: number;
}

/** isLoading을 제외한 해석된 위치 상태 */
export interface ResolvedLocation {
  coords: Coordinates;
  status: 'granted' | 'fallback';
  source: 'gps' | 'lastKnown' | 'default' | 'manual';
  label: string;
  errorMessage: string | null;
  notice: string | null;
}

/** 앱이 처음 마운트되어 GPS를 측정하는 동안의 초기 상태 */
export const INITIAL_LOCATING_LOCATION: LocationState = {
  coords: UIJEONGBU_STATION_COORDS,
  status: 'idle',
  source: 'locating',
  label: LOCATING_LABEL,
  isLoading: true,
  errorMessage: null,
  notice: null,
};

/** 위도·경도가 유효한지 확인합니다. (0,0은 위치 미확인 값으로 간주) */
export function isValidCoordinates(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

/** localStorage에 저장된 JSON 문자열을 LastKnownLocation으로 안전하게 복원합니다. */
export function parseLastKnownLocation(raw: string | null): LastKnownLocation | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    const item = parsed as Record<string, unknown>;
    const lat = item.lat;
    const lng = item.lng;
    if (typeof lat !== 'number' || typeof lng !== 'number') return null;
    if (!isValidCoordinates(lat, lng)) return null;
    const label =
      typeof item.label === 'string' && item.label.trim().length > 0
        ? item.label.trim()
        : CURRENT_LOCATION_LABEL;
    const savedAt =
      typeof item.savedAt === 'number' && Number.isFinite(item.savedAt) ? item.savedAt : 0;
    return { lat, lng, label, savedAt };
  } catch {
    return null;
  }
}

/** GPS 성공 좌표/지역명을 lastKnownLocation 저장 형식으로 만듭니다. */
export function createLastKnownLocation(
  coords: Coordinates,
  label: string | null | undefined,
  savedAt: number = Date.now(),
): LastKnownLocation {
  return {
    lat: coords.lat,
    lng: coords.lng,
    label: normalizeRegionLabel(label) ?? CURRENT_LOCATION_LABEL,
    savedAt,
  };
}

/** 지역명 문자열을 다듬어 비어 있으면 null을 돌려줍니다. */
export function normalizeRegionLabel(regionName: string | null | undefined): string | null {
  if (typeof regionName !== 'string') return null;
  const trimmed = regionName.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * 카카오 coord2regioncode 응답의 2·3단계 지역명으로 표시용 이름을 만듭니다.
 * 예: region_2depth_name "노원구" + region_3depth_name "공릉동" → "노원구 공릉동"
 */
export function formatRegionLabel(depth2: string, depth3: string): string {
  const d2 = depth2.trim();
  const d3 = depth3.trim();
  if (d2 && d3 && d2 !== d3) return `${d2} ${d3}`;
  return d2 || d3;
}

interface KakaoRegionDocument {
  region_type?: string;
  region_1depth_name?: string;
  region_2depth_name?: string;
  region_3depth_name?: string;
}

/**
 * 카카오 좌표→행정구역 변환 API(`/v2/local/geo/coord2regioncode.json`) 응답에서
 * 동 이름(예: "노원구 공릉동", "의정부시 의정부동")을 뽑아냅니다.
 * 행정동(`region_type === 'H'`) 문서를 우선하고, 없으면 첫 문서를 사용합니다.
 * 응답 형식이 어긋나면 null.
 */
export function parseRegionNameFromCoord2RegionCode(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const documents = (data as { documents?: unknown }).documents;
  if (!Array.isArray(documents)) return null;

  const docs = documents.filter(
    (doc): doc is KakaoRegionDocument => typeof doc === 'object' && doc !== null,
  );
  if (docs.length === 0) return null;

  const doc = docs.find((candidate) => candidate.region_type === 'H') ?? docs[0];
  const depth1 = typeof doc.region_1depth_name === 'string' ? doc.region_1depth_name : '';
  const depth2 = typeof doc.region_2depth_name === 'string' ? doc.region_2depth_name : '';
  const depth3 = typeof doc.region_3depth_name === 'string' ? doc.region_3depth_name : '';

  const label = formatRegionLabel(depth2, depth3) || depth1.trim();
  const normalized = normalizeRegionLabel(label);
  return normalized;
}

/**
 * GPS 성공 시 상태: 실제 좌표를 기준으로 쓰고, 지역명이 있으면 그 이름을,
 * 없으면 "현재 위치"를 표시합니다.
 */
export function resolveGpsSuccess(
  coords: Coordinates,
  regionName: string | null = null,
): ResolvedLocation {
  return {
    coords: { lat: coords.lat, lng: coords.lng },
    status: 'granted',
    source: 'gps',
    label: normalizeRegionLabel(regionName) ?? CURRENT_LOCATION_LABEL,
    errorMessage: null,
    notice: null,
  };
}

/**
 * GPS 실패/권한 거부/타임아웃 시 fallback 우선순위:
 * 1) 저장된 최근 위치(lastKnownLocation)가 있으면 그 위치 + 은은한 안내
 * 2) 없으면 최후의 수단으로 의정부역 + 기본 위치 안내
 */
export function resolveGpsFailure(lastKnown: LastKnownLocation | null): ResolvedLocation {
  if (lastKnown) {
    return {
      coords: { lat: lastKnown.lat, lng: lastKnown.lng },
      status: 'fallback',
      source: 'lastKnown',
      label: normalizeRegionLabel(lastKnown.label) ?? CURRENT_LOCATION_LABEL,
      errorMessage: null,
      notice: LAST_KNOWN_NOTICE,
    };
  }
  return {
    coords: { ...UIJEONGBU_STATION_COORDS },
    status: 'fallback',
    source: 'default',
    label: DEFAULT_LOCATION_LABEL,
    errorMessage: DEFAULT_FALLBACK_NOTICE,
    notice: null,
  };
}

/**
 * 사용자가 위치 설정 모달에서 검색 결과(역·동네·주소)를 골랐을 때(세션 중 유지).
 * 좌표는 선택한 장소 기준으로 바꾸고, 라벨은 선택한 장소명(예: 창동역), source는 'manual'입니다.
 * 저장된 최근 GPS 위치(lastKnownLocation)는 건드리지 않습니다.
 */
export function resolveSearchedLocation(place: {
  name: string;
  coords: Coordinates;
}): ResolvedLocation {
  return {
    coords: { lat: place.coords.lat, lng: place.coords.lng },
    status: 'fallback',
    source: 'manual',
    label: normalizeRegionLabel(place.name) ?? DEFAULT_LOCATION_LABEL,
    errorMessage: null,
    notice: null,
  };
}

/**
 * 좌표→행정구역 조회 결과(지역명)를 현재 위치 상태에 반영합니다.
 * - 지금 기준이 GPS(현재 위치)이고 좌표가 그대로일 때만 라벨을 바꿉니다.
 * - 그 사이 사용자가 수동으로 위치를 바꿨거나 다른 GPS 요청이 시작됐으면 그대로 둡니다.
 */
export function applyRegionNameToState(
  state: LocationState,
  coords: Coordinates,
  regionName: string | null | undefined,
): LocationState {
  const label = normalizeRegionLabel(regionName);
  if (!label) return state;
  if (state.source !== 'gps') return state;
  if (
    Math.abs(state.coords.lat - coords.lat) > 1e-6 ||
    Math.abs(state.coords.lng - coords.lng) > 1e-6
  ) {
    return state;
  }
  if (state.label === label) return state;
  return { ...state, label };
}
