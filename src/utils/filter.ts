import type { Category, RestaurantWithDistance } from '../types';

/** '가성비'(value) 카테고리에서 가격만으로 자동 포함하는 최대 가격(원) */
export const VALUE_AUTO_INCLUDE_MAX_PRICE = 10000;

/**
 * 기본 카테고리 키워드가 다른 단어 안에 우연히 들어가 생기는 오탐을 막는 차단어 목록.
 * - '커리' ← '베이커리' (빵집이 세계음식으로 잡히는 오탐, 창동역 실측 24곳)
 * - '터키' ← '켄터키' (치킨집이 세계음식으로 잡히는 오탐, 창동역 실측 2곳)
 * - '파스타' ← '면/파스타' (모든 면 요리 태그에 붙는 복합 라벨, 면 요리집이 데이트로 잡히는 오탐, 창동역 실측 26곳)
 * 기본 카테고리(!isCustom)에만 적용해 사용자 커스텀 카테고리의 기존 부분 문자열 매칭은 그대로 보존합니다.
 */
const DEFAULT_KEYWORD_BLOCKERS: Record<string, string[]> = {
  커리: ['베이커리'],
  터키: ['켄터키'],
  파스타: ['면/파스타'],
};

function containsKeyword(
  searchableText: string,
  normalizedKeyword: string,
  isCustomCategory: boolean,
): boolean {
  if (isCustomCategory) {
    return searchableText.includes(normalizedKeyword);
  }
  const blockers = DEFAULT_KEYWORD_BLOCKERS[normalizedKeyword];
  if (!blockers) {
    return searchableText.includes(normalizedKeyword);
  }
  let cleaned = searchableText;
  for (const blocker of blockers) {
    cleaned = cleaned.split(blocker).join(' ');
  }
  return cleaned.includes(normalizedKeyword);
}

/**
 * 식당명, 대표 메뉴, 음식 분류, 설명, 태그 중 하나라도 카테고리 키워드와 일치하면 true를 반환합니다.
 * - '전체'(all) 또는 키워드가 비어 있는 카테고리는 모든 식당을 포함합니다.
 * - '가성비'(value) 카테고리는 가격이 확인되어 있고(`price !== null`) 10,000원 이하이면
 *   키워드가 없어도 자동으로 포함합니다(향후 공공데이터·실제 가격이 붙는 즉시 반영).
 * - 기본 카테고리의 위험 키워드('커리'·'터키'·'파스타')는 차단어(베이커리·켄터키·면/파스타) 안의
 *   부분 일치를 무시해 오탐을 막습니다.
 * - 그 외 사용자 커스텀 카테고리와 키워드 매칭 동작은 동일합니다.
 */
export function matchesCategory(restaurant: RestaurantWithDistance, category: Category): boolean {
  if (category.id === 'all' || category.keywords.length === 0) {
    return true;
  }

  if (
    category.id === 'value' &&
    restaurant.price !== null &&
    restaurant.price <= VALUE_AUTO_INCLUDE_MAX_PRICE
  ) {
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
    return (
      normalized.length > 0 &&
      containsKeyword(searchableText, normalized, category.isCustom)
    );
  });
}
