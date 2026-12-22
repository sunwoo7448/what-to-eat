import type { Coordinates, Restaurant, RestaurantWithDistance, WalkRadius } from '../types';

export const WALK_SPEED_METERS_PER_MIN = 67;

export const UIJEONGBU_STATION_COORDS: Coordinates = {
  lat: 37.7381,
  lng: 127.0459,
};

export const RADIUS_OPTIONS: { value: WalkRadius; label: string; distanceLabel: string }[] = [
  { value: 700, label: '10분', distanceLabel: '700m' },
  { value: 1400, label: '20분', distanceLabel: '1.4km' },
  { value: 2000, label: '30분', distanceLabel: '2.0km' },
];

const EARTH_RADIUS_METERS = 6371000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * 하버사인(Haversine) 공식으로 두 위도·경도 좌표 사이의 직선 거리(m)를 계산합니다.
 */
export function calculateDistanceMeters(from: Coordinates, to: Coordinates): number {
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(from.lat)) *
      Math.cos(toRadians(to.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

/**
 * 보행 속도 67m/분 기준으로 도보 예상 시간(분)을 계산합니다.
 */
export function calculateWalkMinutes(distanceMeters: number): number {
  return Math.max(1, Math.ceil(distanceMeters / WALK_SPEED_METERS_PER_MIN));
}

export function formatDistance(distanceMeters: number): string {
  if (distanceMeters < 1000) {
    return `${distanceMeters}m`;
  }
  return `${(distanceMeters / 1000).toFixed(1)}km`;
}

export function enrichRestaurantsWithDistance(
  restaurants: Restaurant[],
  origin: Coordinates,
): RestaurantWithDistance[] {
  return restaurants
    .map((restaurant) => {
      const distanceMeters = calculateDistanceMeters(origin, {
        lat: restaurant.lat,
        lng: restaurant.lng,
      });
      return {
        ...restaurant,
        distanceMeters,
        walkMinutes: calculateWalkMinutes(distanceMeters),
      };
    })
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}
