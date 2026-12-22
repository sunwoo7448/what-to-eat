import type { BalanceChoice, BrothType, StapleType } from '../types';

export interface BalanceCandidate {
  brothType: BrothType;
  stapleType: StapleType;
  price: number | null;
}

export interface BalanceEvaluation<T extends BalanceCandidate> {
  list: T[];
  /** 3단계 가격 필터에서 가격 미확인(null)으로 제외된 가게 수 */
  excludedUnknownPriceCount: number;
  /** 통과 후보 전부의 price가 null이라 가격 필터를 건너뛴 경우 true */
  skippedPriceFilter: boolean;
}

/**
 * 1·2단계(국물/볶음·구이 → 밥/면·빵)로 후보를 거른 뒤 3단계 가격 필터를 적용합니다.
 * - 후보 중 가격이 있는 가게가 하나라도 있으면 기존 규칙대로 가격 미확인 가게를 제외합니다.
 * - 후보가 1곳 이상인데 전부 price === null이면 0곳으로 막히지 않게 가격 필터를 건너뜁니다.
 */
export function evaluateBalance<T extends BalanceCandidate>(
  restaurants: T[],
  balance: BalanceChoice,
): BalanceEvaluation<T> {
  let list = restaurants;
  if (balance.broth) {
    list = list.filter((item) => item.brothType === balance.broth);
  }
  if (balance.staple) {
    list = list.filter((item) => item.stapleType === balance.staple);
  }

  if (!balance.priceTier) {
    return { list, excludedUnknownPriceCount: 0, skippedPriceFilter: false };
  }

  const hasKnownPrice = list.some((item) => item.price !== null);
  if (list.length > 0 && !hasKnownPrice) {
    return { list, excludedUnknownPriceCount: 0, skippedPriceFilter: true };
  }

  const priceTier = balance.priceTier;
  const excludedUnknownPriceCount = list.filter((item) => item.price === null).length;
  const filtered = list.filter((item) => {
    if (item.price === null) return false;
    return priceTier === 'under_10k' ? item.price <= 10000 : item.price > 10000;
  });

  return { list: filtered, excludedUnknownPriceCount, skippedPriceFilter: false };
}
