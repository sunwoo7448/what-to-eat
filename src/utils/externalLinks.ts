import type { Restaurant } from '../types';
import { isValidCoordinates } from './location';

/** 행정구역 토큰으로 인정할 접미사 (예: 서울특별시, 해운대구, 의정부시, 상계동, 은현면) */
const REGION_TOKEN_RE = /^[가-힣]{1,}(?:시|군|구|읍|면|동)$/;

/** 주소 자리에 들어오는 일반 자리표시자 — 지역 추출에서 제외 */
const ADDRESS_PLACEHOLDERS = new Set([
  '대한민국',
  '현재 위치',
  '현재위치',
  '주소 미제공',
  '주소 정보 없음',
  '주소 없음',
  '위치 미확인',
  '미확인',
]);

/** 검색어에 붙일 지역 토큰 최대 개수 (예: 성남시 분당구 판교동) */
const MAX_REGION_TOKENS = 3;

/**
 * 주소에서 네이버 지도 검색어에 붙일 지역명을 추출합니다.
 * - 예: '서울 노원구 상계동 123' -> '노원구 상계동'
 * - 예: '경기 의정부시 시민로 80' -> '의정부시'
 * - 예: '경기 성남시 분당구 판교역로 166' -> '성남시 분당구'
 * - 행정구역 토큰이 없으면 빈 문자열(특정 지역을 임의로 붙이지 않음).
 */
export function extractRegionFromAddress(address?: string): string {
  const trimmed = (address ?? '').trim();
  if (!trimmed || ADDRESS_PLACEHOLDERS.has(trimmed)) return '';

  const tokens = trimmed
    .split(/\s+/)
    .map((token) => token.replace(/^[([{<]+|[)\]}>,.]+$/g, ''))
    .filter((token) => token.length >= 2 && !ADDRESS_PLACEHOLDERS.has(token));

  const regionTokens = tokens.filter(
    (token) => !/\d/.test(token) && REGION_TOKEN_RE.test(token),
  );

  return regionTokens.slice(-MAX_REGION_TOKENS).join(' ');
}

/**
 * 네이버 지도 링크를 만듭니다.
 * - 검색어에는 주소(지역명)를 붙이지 않고 가게 이름만 넣습니다. ('본점' 등 이름은 그대로 유지)
 * - 유효한 좌표가 있으면 검색 결과와 함께 지도 중심도 가게 위치로 맞춥니다.
 *   · 이름+좌표: /p/search/<이름>?c=<lng>,<lat>,15,0,0,0,dh
 *   · 이름만: /p/search/<이름>
 *   · 좌표만: /p/?c=<lng>,<lat>,17,0,0,0,dh
 */
export function buildNaverMapUrl(
  restaurant: Pick<Restaurant, 'name' | 'address' | 'lat' | 'lng'>,
): string {
  const name = (restaurant.name ?? '').trim();
  const hasCoords = isValidCoordinates(restaurant.lat, restaurant.lng);

  if (name) {
    const searchUrl = `https://map.naver.com/p/search/${encodeURIComponent(name)}`;
    return hasCoords
      ? `${searchUrl}?c=${restaurant.lng},${restaurant.lat},15,0,0,0,dh`
      : searchUrl;
  }
  if (hasCoords) {
    return `https://map.naver.com/p/?c=${restaurant.lng},${restaurant.lat},17,0,0,0,dh`;
  }
  return 'https://map.naver.com/p/';
}

export function buildGoogleSearchUrl(restaurant: Pick<Restaurant, 'name' | 'address'>): string {
  const query = encodeURIComponent(`${restaurant.name} ${restaurant.address} 메뉴 가격`);
  return `https://www.google.com/search?q=${query}`;
}
