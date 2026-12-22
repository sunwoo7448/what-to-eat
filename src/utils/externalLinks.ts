import type { Restaurant } from '../types';

export function buildNaverMapUrl(restaurant: Pick<Restaurant, 'name' | 'address'>): string {
  const query = encodeURIComponent(`${restaurant.name} 의정부`);
  return `https://map.naver.com/p/search/${query}`;
}

export function buildGoogleSearchUrl(restaurant: Pick<Restaurant, 'name' | 'address'>): string {
  const query = encodeURIComponent(`${restaurant.name} ${restaurant.address} 메뉴 가격`);
  return `https://www.google.com/search?q=${query}`;
}
