import { SAMPLE_RESTAURANTS } from '../data/restaurants';
import type { Coordinates, Restaurant, WalkRadius } from '../types';

export interface FetchRestaurantsParams {
  origin: Coordinates;
  radius: WalkRadius;
}

export interface RestaurantDataSource {
  source: 'sample' | 'kakao';
  restaurants: Restaurant[];
}

/**
 * 1단계에서는 샘플 데이터를 반환합니다.
 * 2단계에서 VITE_KAKAO_REST_API_KEY(.env)와 카카오 로컬 API(FD6 음식점 카테고리 반경 검색)를
 * 이 함수 내부에 연동해 실제 주변 식당을 반환하도록 확장할 예정입니다.
 */
export async function fetchNearbyRestaurants(
  _params: FetchRestaurantsParams,
): Promise<RestaurantDataSource> {
  return {
    source: 'sample',
    restaurants: SAMPLE_RESTAURANTS,
  };
}
