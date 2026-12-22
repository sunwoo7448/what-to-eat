import type { Category, RestaurantWithDistance } from '../types';

/**
 * 식당명, 대표 메뉴, 음식 분류, 설명, 태그 중 하나라도 카테고리 키워드와 일치하면 true를 반환합니다.
 */
export function matchesCategory(restaurant: RestaurantWithDistance, category: Category): boolean {
  if (category.id === 'all' || category.keywords.length === 0) {
    return true;
  }

  const searchableText = [
    restaurant.name,
    restaurant.signatureMenu ?? '',
    restaurant.foodCategory,
    restaurant.description,
    ...restaurant.tags,
  ]
    .join(' ')
    .toLowerCase();

  return category.keywords.some((keyword) => {
    const normalized = keyword.trim().toLowerCase();
    return normalized.length > 0 && searchableText.includes(normalized);
  });
}
