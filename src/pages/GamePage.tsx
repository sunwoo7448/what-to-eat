import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Heart,
  Info,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import { RouletteWheel } from '../components/RouletteWheel';
import type {
  BalanceChoice,
  BrothType,
  PriceTier,
  RestaurantWithDistance,
  StapleType,
  WalkRadius,
} from '../types';
import { RADIUS_OPTIONS, formatDistance } from '../utils/distance';
import { buildNaverMapUrl } from '../utils/externalLinks';

export type RouletteSource = 'all' | 'keep' | 'balance';

interface GamePageProps {
  restaurants: RestaurantWithDistance[];
  keptIds: string[];
  radius: WalkRadius;
  defaultSource?: RouletteSource;
  onChangeRadius: (radius: WalkRadius) => void;
  onSelectRestaurant: (restaurant: RestaurantWithDistance) => void;
  onToggleKeep: (id: string) => void;
}

const INITIAL_BALANCE: BalanceChoice = {
  broth: null,
  staple: null,
  priceTier: null,
};

export function GamePage({
  restaurants,
  keptIds,
  radius,
  defaultSource = 'balance',
  onChangeRadius,
  onSelectRestaurant,
  onToggleKeep,
}: GamePageProps) {
  const [balance, setBalance] = useState<BalanceChoice>(INITIAL_BALANCE);
  const [source, setSource] = useState<RouletteSource>(defaultSource);

  useEffect(() => {
    setSource(defaultSource);
  }, [defaultSource]);

  const keptIdSet = useMemo(() => new Set(keptIds), [keptIds]);

  const nearbyRestaurants = useMemo(
    () => restaurants.filter((item) => item.distanceMeters <= radius),
    [restaurants, radius],
  );

  const keptRestaurants = useMemo(
    () => restaurants.filter((item) => keptIdSet.has(item.id)),
    [restaurants, keptIdSet],
  );

  const balanceEvaluation = useMemo(() => {
    let list = nearbyRestaurants;
    if (balance.broth) {
      list = list.filter((item) => item.brothType === balance.broth);
    }
    if (balance.staple) {
      list = list.filter((item) => item.stapleType === balance.staple);
    }

    let excludedUnknownPriceCount = 0;
    if (balance.priceTier) {
      excludedUnknownPriceCount = list.filter((item) => item.price === null).length;
      list = list.filter((item) => {
        if (item.price === null) return false;
        return balance.priceTier === 'under_10k' ? item.price <= 10000 : item.price > 10000;
      });
    }

    return {
      list,
      excludedUnknownPriceCount,
    };
  }, [nearbyRestaurants, balance]);

  const isBalanceComplete =
    balance.broth !== null && balance.staple !== null && balance.priceTier !== null;

  const currentStep =
    balance.broth === null ? 1 : balance.staple === null ? 2 : balance.priceTier === null ? 3 : 4;

  const targetRestaurants = useMemo(() => {
    if (source === 'all') return nearbyRestaurants;
    if (source === 'keep') return keptRestaurants;
    return balanceEvaluation.list;
  }, [source, nearbyRestaurants, keptRestaurants, balanceEvaluation.list]);

  const currentRadiusOption = RADIUS_OPTIONS.find((opt) => opt.value === radius);

  const handleResetBalance = () => {
    setBalance(INITIAL_BALANCE);
    setSource('balance');
  };

  const handleSelectBroth = (broth: BrothType) => {
    setBalance({ broth, staple: null, priceTier: null });
    setSource('balance');
  };

  const handleSelectStaple = (staple: StapleType) => {
    setBalance((prev) => ({ ...prev, staple, priceTier: null }));
    setSource('balance');
  };

  const handleSelectPriceTier = (priceTier: PriceTier) => {
    setBalance((prev) => ({ ...prev, priceTier }));
    setSource('balance');
  };

  const summaryLabels = [
    balance.broth === 'soup' ? '국물' : balance.broth === 'grill_stir' ? '볶음·구이' : null,
    balance.staple === 'rice' ? '밥' : balance.staple === 'noodle_bread' ? '면·빵' : null,
    balance.priceTier === 'under_10k'
      ? '1만원 이하'
      : balance.priceTier === 'over_10k'
        ? '1만원대 이상'
        : null,
  ].filter((item): item is string => item !== null);

  return (
    <div className="min-h-dvh pb-28">
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-slate-50/92 px-4 pt-4 pb-3 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/92">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
              밸런스 · 룰렛
            </h1>
            <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              3단계 선택으로 좁히고, 랜덤 룰렛으로 결정해요
            </p>
          </div>
          {summaryLabels.length > 0 && (
            <button
              type="button"
              onClick={handleResetBalance}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition active:scale-95 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              다시 고르기
            </button>
          )}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-200/70 p-1 dark:bg-zinc-900">
          {RADIUS_OPTIONS.map((option) => {
            const isSelected = radius === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onChangeRadius(option.value)}
                aria-pressed={isSelected}
                className={`rounded-xl px-2 py-1.5 text-center text-[11px] font-bold transition ${
                  isSelected
                    ? 'bg-white text-orange-600 shadow-xs dark:bg-zinc-800 dark:text-orange-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400'
                }`}
              >
                {option.label} ({option.distanceLabel})
              </button>
            );
          })}
        </div>
      </header>

      <main className="space-y-5 px-4 pt-4">
        {/* 3단계 밸런스 게임 카드 */}
        <section
          className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
          aria-label="3단계 밸런스 게임"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-zinc-50">
              오늘의 3단계 밸런스 게임
            </h2>
            <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-700 dark:bg-orange-500/20 dark:text-orange-300">
              {isBalanceComplete ? '완료!' : `${currentStep} / 3단계`}
            </span>
          </div>

          <div className="mb-4 grid grid-cols-3 gap-1.5">
            {[1, 2, 3].map((step) => (
              <div
                key={step}
                className={`h-1.5 rounded-full transition ${
                  step < currentStep || isBalanceComplete
                    ? 'bg-orange-500'
                    : step === currentStep
                      ? 'bg-orange-300 dark:bg-orange-500/50'
                      : 'bg-slate-200 dark:bg-zinc-800'
                }`}
              />
            ))}
          </div>

          {!isBalanceComplete ? (
            <div className="space-y-3">
              {currentStep === 1 && (
                <div>
                  <p className="mb-2.5 text-center text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    1단계 · 지금 더 끌리는 스타일은?
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <ChoiceButton
                      emoji="🍲"
                      title="국물"
                      subtitle="찌개 · 국밥 · 라멘"
                      onClick={() => handleSelectBroth('soup')}
                    />
                    <ChoiceButton
                      emoji="🔥"
                      title="볶음·구이"
                      subtitle="제육 · 고기 · 파스타"
                      onClick={() => handleSelectBroth('grill_stir')}
                    />
                  </div>
                </div>
              )}

              {currentStep === 2 && (
                <div>
                  <p className="mb-2.5 text-center text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    2단계 · 주식으로 어떤 쪽?
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <ChoiceButton
                      emoji="🍚"
                      title="밥"
                      subtitle="정식 · 국밥 · 초밥"
                      onClick={() => handleSelectStaple('rice')}
                    />
                    <ChoiceButton
                      emoji="🍜"
                      title="면·빵"
                      subtitle="국수 · 파스타 · 버거"
                      onClick={() => handleSelectStaple('noodle_bread')}
                    />
                  </div>
                </div>
              )}

              {currentStep === 3 && (
                <div>
                  <p className="mb-2.5 text-center text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    3단계 · 오늘 예산은?
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <ChoiceButton
                      emoji="💸"
                      title="1만원 이하"
                      subtitle="10,000원 이하 메뉴"
                      onClick={() => handleSelectPriceTier('under_10k')}
                    />
                    <ChoiceButton
                      emoji="💳"
                      title="1만원대 이상"
                      subtitle="10,000원 초과 메뉴"
                      onClick={() => handleSelectPriceTier('over_10k')}
                    />
                  </div>
                  <p className="mt-2.5 text-center text-[11px] text-slate-500 dark:text-zinc-400">
                    가격 미확인(null) 가게는 3단계 필터 결과에서 제외됩니다.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-orange-50/80 p-3.5 dark:bg-orange-500/10">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-orange-800 dark:text-orange-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>선택 완료: {summaryLabels.join(' → ')}</span>
                </div>
                <span className="shrink-0 text-xs font-extrabold text-orange-600 dark:text-orange-400">
                  {balanceEvaluation.list.length}곳
                </span>
              </div>
              <button
                type="button"
                onClick={handleResetBalance}
                className="mt-2.5 text-xs font-bold text-orange-700 underline underline-offset-2 dark:text-orange-300"
              >
                조건 다시 고르기
              </button>
            </div>
          )}

          {summaryLabels.length > 0 && !isBalanceComplete && (
            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-zinc-800">
              {summaryLabels.map((label) => (
                <span
                  key={label}
                  className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  {label}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* 룰렛 대상 선택 */}
        <section aria-label="룰렛 대상 선택">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-zinc-50">
              룰렛 대상 선택
            </h2>
            <span className="text-[11px] text-slate-500 dark:text-zinc-400">
              {source === 'keep'
                ? '저장한 전체 기준'
                : `${currentRadiusOption?.label} (${currentRadiusOption?.distanceLabel}) 기준`}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <SourceTabButton
              active={source === 'all'}
              label="전체 주변"
              count={nearbyRestaurants.length}
              onClick={() => setSource('all')}
            />
            <SourceTabButton
              active={source === 'keep'}
              label="내 KEEP"
              count={keptRestaurants.length}
              onClick={() => setSource('keep')}
            />
            <SourceTabButton
              active={source === 'balance'}
              label="밸런스 결과"
              count={balanceEvaluation.list.length}
              onClick={() => setSource('balance')}
            />
          </div>

          {source === 'balance' && balance.priceTier !== null && balanceEvaluation.excludedUnknownPriceCount > 0 && (
            <div className="mt-2.5 flex items-start gap-2 rounded-2xl bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>가격 미확인 가게는 제외됨</strong> (현재 조건에서{' '}
                {balanceEvaluation.excludedUnknownPriceCount}곳 제외 · <code>전체 주변</code> 또는{' '}
                <code>내 KEEP</code>에서는 포함돼요)
              </span>
            </div>
          )}
        </section>

        {/* 결과 영역: 0곳 / 1곳 / 2곳 이상(룰렛) */}
        <section aria-label="룰렛 실행 및 결과">
          {targetRestaurants.length === 0 && (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center dark:border-zinc-700 dark:bg-zinc-900">
              <p className="text-4xl" aria-hidden="true">
                😢
              </p>
              <h3 className="mt-3 text-base font-extrabold text-slate-900 dark:text-zinc-50">
                조건에 맞는 식당이 없어요
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
                {source === 'keep'
                  ? '아직 KEEP 보관함에 저장된 식당이 없어요. 홈이나 릴스에서 하트를 눌러 저장해 보세요.'
                  : '선택한 조건을 바꾸거나 전체 주변 식당으로 룰렛을 돌려 보세요.'}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {source === 'balance' && (
                  <button
                    type="button"
                    onClick={handleResetBalance}
                    className="rounded-full bg-slate-900 px-4 py-2.5 text-xs font-bold text-white dark:bg-zinc-100 dark:text-zinc-900"
                  >
                    조건 다시 고르기
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSource('all')}
                  className="rounded-full bg-orange-500 px-4 py-2.5 text-xs font-bold text-white"
                >
                  전체 주변으로 돌리기
                </button>
              </div>
            </div>
          )}

          {targetRestaurants.length === 1 && (
            <SingleWinnerCard
              restaurant={targetRestaurants[0]}
              isKept={keptIdSet.has(targetRestaurants[0].id)}
              onSelectRestaurant={onSelectRestaurant}
              onToggleKeep={onToggleKeep}
              onReset={handleResetBalance}
              onSwitchToAll={() => setSource('all')}
              isBalanceMode={source === 'balance'}
            />
          )}

          {targetRestaurants.length >= 2 && (
            <RouletteWheel
              restaurants={targetRestaurants}
              keptIds={keptIds}
              onSelectRestaurant={onSelectRestaurant}
              onToggleKeep={onToggleKeep}
            />
          )}
        </section>
      </main>
    </div>
  );
}

interface ChoiceButtonProps {
  emoji: string;
  title: string;
  subtitle: string;
  onClick: () => void;
}

function ChoiceButton({ emoji, title, subtitle, onClick }: ChoiceButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 px-3 py-5 text-center transition active:scale-[0.97] hover:border-orange-400 hover:bg-orange-50/70 dark:border-zinc-700 dark:bg-zinc-800/80 dark:hover:border-orange-400 dark:hover:bg-orange-500/10"
    >
      <span className="text-3xl leading-none" aria-hidden="true">
        {emoji}
      </span>
      <span className="mt-2.5 text-sm font-extrabold text-slate-900 dark:text-zinc-50">
        {title}
      </span>
      <span className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">{subtitle}</span>
    </button>
  );
}

interface SourceTabButtonProps {
  active: boolean;
  label: string;
  count: number;
  onClick: () => void;
}

function SourceTabButton({ active, label, count, onClick }: SourceTabButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-2xl px-2 py-2.5 text-center transition active:scale-[0.98] ${
        active
          ? 'bg-slate-900 text-white shadow-xs dark:bg-orange-500 dark:text-white'
          : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
      }`}
    >
      <div className="text-xs font-bold">{label}</div>
      <div className={`mt-0.5 text-[11px] font-semibold ${active ? 'opacity-90' : 'text-orange-600 dark:text-orange-400'}`}>
        {count}곳
      </div>
    </button>
  );
}

interface SingleWinnerCardProps {
  restaurant: RestaurantWithDistance;
  isKept: boolean;
  isBalanceMode: boolean;
  onSelectRestaurant: (restaurant: RestaurantWithDistance) => void;
  onToggleKeep: (id: string) => void;
  onReset: () => void;
  onSwitchToAll: () => void;
}

function SingleWinnerCard({
  restaurant,
  isKept,
  isBalanceMode,
  onSelectRestaurant,
  onToggleKeep,
  onReset,
  onSwitchToAll,
}: SingleWinnerCardProps) {
  return (
    <div className="rounded-3xl border border-orange-200 bg-white p-5 shadow-sm dark:border-orange-500/40 dark:bg-zinc-900">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-extrabold text-orange-700 dark:bg-orange-500/20 dark:text-orange-300">
          후보가 1곳이라 바로 확정 추천!
        </span>
      </div>

      <div className="mt-4 flex items-center gap-3.5">
        <div
          className={`flex h-18 w-18 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${restaurant.gradientClass} text-4xl shadow-inner`}
          aria-hidden="true"
        >
          {restaurant.emoji}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            {restaurant.foodCategory}
          </p>
          <h3 className="truncate text-lg font-extrabold text-slate-900 dark:text-zinc-50">
            {restaurant.name}
          </h3>
          <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-zinc-300">
            대표: {restaurant.signatureMenu}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs">
            <span className="inline-flex items-center gap-0.5 font-semibold text-orange-600 dark:text-orange-400">
              <MapPin className="h-3.5 w-3.5" />
              도보 {restaurant.walkMinutes}분 ({formatDistance(restaurant.distanceMeters)})
            </span>
            {restaurant.price !== null ? (
              <span className="font-bold text-slate-900 dark:text-zinc-100">
                {restaurant.price.toLocaleString('ko-KR')}원
              </span>
            ) : (
              <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                가격 미확인
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onToggleKeep(restaurant.id)}
          className={`flex items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-xs font-bold transition ${
            isKept
              ? 'bg-rose-500 text-white'
              : 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-200'
          }`}
        >
          <Heart className="h-3.5 w-3.5" fill={isKept ? 'currentColor' : 'none'} />
          {isKept ? 'KEEP됨' : 'KEEP'}
        </button>
        <button
          type="button"
          onClick={() => onSelectRestaurant(restaurant)}
          className="flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-2 py-2.5 text-xs font-bold text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          <Info className="h-3.5 w-3.5" />
          상세보기
        </button>
        <a
          href={buildNaverMapUrl(restaurant)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-1 rounded-xl bg-[#03C75A] px-2 py-2.5 text-xs font-bold text-white"
        >
          길찾기
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      <div className="mt-3 flex justify-center gap-3 border-t border-slate-100 pt-3 text-xs dark:border-zinc-800">
        {isBalanceMode && (
          <button
            type="button"
            onClick={onReset}
            className="font-semibold text-slate-600 underline underline-offset-2 dark:text-zinc-300"
          >
            조건 다시 고르기
          </button>
        )}
        <button
          type="button"
          onClick={onSwitchToAll}
          className="font-semibold text-orange-600 underline underline-offset-2 dark:text-orange-400"
        >
          전체 주변으로 돌리기
        </button>
      </div>
    </div>
  );
}
