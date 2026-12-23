import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Dices,
  ExternalLink,
  Heart,
  Info,
  MapPin,
  RotateCcw,
  UtensilsCrossed,
} from 'lucide-react';
import { AiPhotoBadge, AI_PHOTO_BADGE_SHORT, FoodPhoto } from '../components/FoodPhoto';
import { RouletteWheel } from '../components/RouletteWheel';
import type { PriceTier, RestaurantWithDistance, WalkRadius } from '../types';
import { RADIUS_OPTIONS, formatDistance } from '../utils/distance';
import {
  BIG_FRAMES,
  INITIAL_BALANCE_SELECTION,
  STYLE_AXES,
  applyFrameSelection,
  applyPriceSelection,
  applyStyleSelection,
  evaluateBalanceFlow,
  goBackBalance,
} from '../utils/balance';
import type { BalanceSelection, BigFrameId, StyleAxisId, StyleSide } from '../utils/balance';
import { buildNaverMapUrl } from '../utils/externalLinks';
import { DEFAULT_FOOD_PHOTO, getFoodPhotoPath } from '../utils/foodPhoto';
import type { FoodPhotoKey } from '../utils/foodPhoto';

export type RouletteSource = 'all' | 'keep' | 'balance';

interface GamePageProps {
  restaurants: RestaurantWithDistance[];
  keptIds: string[];
  radius: WalkRadius;
  defaultSource?: RouletteSource;
  onChangeRadius: (radius: WalkRadius) => void;
  onSelectRestaurant: (restaurant: RestaurantWithDistance) => void;
  onToggleKeep: (id: string) => void;
  /** 룰렛 회전 상태가 바뀔 때 App으로 알려줍니다 (회전 중 탭 스와이프 잠금용). */
  onRouletteSpinningChange?: (spinning: boolean) => void;
}

export function GamePage({
  restaurants,
  keptIds,
  radius,
  defaultSource = 'balance',
  onChangeRadius,
  onSelectRestaurant,
  onToggleKeep,
  onRouletteSpinningChange,
}: GamePageProps) {
  const [selection, setSelection] = useState<BalanceSelection>(INITIAL_BALANCE_SELECTION);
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

  const balanceFlow = useMemo(
    () => evaluateBalanceFlow(nearbyRestaurants, selection),
    [nearbyRestaurants, selection],
  );

  const isBalanceComplete = balanceFlow.stage === 'result';
  const currentStep =
    balanceFlow.stage === 'frame'
      ? 1
      : balanceFlow.stage === 'style'
        ? 2
        : balanceFlow.stage === 'price'
          ? 3
          : 4;

  const targetRestaurants = useMemo(() => {
    if (source === 'all') return nearbyRestaurants;
    if (source === 'keep') return keptRestaurants;
    return isBalanceComplete ? balanceFlow.finalPlaces : [];
  }, [source, nearbyRestaurants, keptRestaurants, isBalanceComplete, balanceFlow.finalPlaces]);

  const currentRadiusOption = RADIUS_OPTIONS.find((opt) => opt.value === radius);

  const handleResetBalance = () => {
    setSelection(INITIAL_BALANCE_SELECTION);
    setSource('balance');
  };

  const handleSelectFrame = (frame: BigFrameId | null) => {
    setSelection(applyFrameSelection(frame));
    setSource('balance');
  };

  const handleSelectStyle = (axisId: StyleAxisId, side: StyleSide | null) => {
    setSelection((prev) => applyStyleSelection(prev, axisId, side));
    setSource('balance');
  };

  const handleSelectPriceTier = (priceTier: PriceTier) => {
    setSelection((prev) => applyPriceSelection(prev, priceTier));
    setSource('balance');
  };

  const handleBackBalance = () => {
    setSelection((prev) => goBackBalance(prev));
    setSource('balance');
  };

  const summaryLabels: string[] = [];
  if (selection.frameDecided) {
    const frameDefinition = selection.frame
      ? BIG_FRAMES.find((frame) => frame.id === selection.frame)
      : null;
    summaryLabels.push(frameDefinition ? frameDefinition.label : '전체');
    for (const axis of STYLE_AXES) {
      if (!Object.prototype.hasOwnProperty.call(selection.styles, axis.id)) continue;
      const side = selection.styles[axis.id];
      if (side === 'left') summaryLabels.push(axis.leftLabel);
      else if (side === 'right') summaryLabels.push(axis.rightLabel);
    }
    if (selection.priceTier === 'under_10k') summaryLabels.push('1만원 이하');
    else if (selection.priceTier === 'over_10k') summaryLabels.push('1만원대 이상');
    else if (balanceFlow.skippedPriceFilter) summaryLabels.push('가격 필터 건너뜀');
  }

  const axisStep = balanceFlow.currentAxis;

  return (
    <div className="min-h-full bg-bg pb-28">
      <header className="sticky top-0 z-20 border-b border-divider bg-bg/95 px-4 pt-3 pb-2.5 backdrop-blur-sm safe-pt">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-[19px] font-extrabold tracking-tight text-ink">밸런스 · 룰렛</h1>
            <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
              큰 갈래 → 스타일 → 가격으로 좁혀 랜덤 룰렛으로 결정해요
            </p>
          </div>
          {summaryLabels.length > 0 && (
            <button
              type="button"
              onClick={handleResetBalance}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-card px-3 py-1.5 text-xs font-semibold text-ink-sub transition active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              다시 고르기
            </button>
          )}
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-surface p-1">
          {RADIUS_OPTIONS.map((option) => {
            const isSelected = radius === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onChangeRadius(option.value)}
                aria-pressed={isSelected}
                className={`rounded-lg px-2 py-1.5 text-center text-[11px] font-bold transition ${
                  isSelected
                    ? 'bg-bg text-ink ring-1 ring-line'
                    : 'text-ink-sub hover:text-ink'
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
          className="rounded-2xl border border-line bg-card p-4"
          aria-label="3단계 밸런스 게임"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink">오늘의 밸런스 게임</h2>
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-bold text-accent-ink">
              {isBalanceComplete ? '완료' : `${currentStep} / 3단계`}
            </span>
          </div>

          <div className="mb-4 grid grid-cols-3 gap-1.5">
            {[1, 2, 3].map((step) => (
              <div
                key={step}
                className={`h-1 rounded-full transition ${
                  step < currentStep || isBalanceComplete
                    ? 'bg-accent'
                    : step === currentStep
                      ? 'bg-accent/40'
                      : 'bg-surface'
                }`}
              />
            ))}
          </div>

          {balanceFlow.stage === 'frame' && (
            <div>
              <p className="mb-2.5 text-center text-xs font-semibold text-ink-sub">
                1단계 · 어떤 갈래가 당기세요?
              </p>

              {balanceFlow.frameCounts.length === 0 ? (
                <p className="rounded-xl bg-surface px-3.5 py-4 text-center text-xs leading-relaxed text-ink-sub">
                  주변 반경에서 갈래를 분류할 수 있는 음식점을 찾지 못했어요. 반경을 넓히거나
                  아래 <strong>상관없어</strong>를 눌러 주세요.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {balanceFlow.frameCounts.map(({ frame, count }) => (
                    <FrameTileCard
                      key={frame.id}
                      label={frame.label}
                      count={count}
                      photoKey={frame.photoKey}
                      selected={selection.frame === frame.id}
                      onClick={() => handleSelectFrame(frame.id)}
                    />
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => handleSelectFrame(null)}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line bg-bg px-4 py-2.5 text-xs font-semibold text-ink-sub transition active:scale-[0.99] hover:text-accent"
              >
                상관없어 (전체 {nearbyRestaurants.length}곳)
              </button>
            </div>
          )}

          {balanceFlow.stage === 'style' && axisStep && (
            <div>
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleBackBalance}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1 text-[11px] font-semibold text-ink-sub transition active:scale-95"
                >
                  <ArrowLeft className="h-3 w-3" /> 이전
                </button>
                <p className="flex-1 text-center text-xs font-semibold text-ink-sub">
                  2단계 · {axisStep.axis.question}
                </p>
                <span className="w-14 text-right text-[10px] font-semibold text-ink-muted">
                  {balanceFlow.currentPlaces.length}곳 중
                </span>
              </div>

              <div className="relative grid grid-cols-2 gap-2.5">
                <VsImageCard
                  label={axisStep.axis.leftLabel}
                  count={axisStep.counts.left.length}
                  photoKey={axisStep.axis.leftPhotoKey}
                  onClick={() => handleSelectStyle(axisStep.axis.id, 'left')}
                />
                <VsImageCard
                  label={axisStep.axis.rightLabel}
                  count={axisStep.counts.right.length}
                  photoKey={axisStep.axis.rightPhotoKey}
                  onClick={() => handleSelectStyle(axisStep.axis.id, 'right')}
                />
                <span className="pointer-events-none absolute top-1/2 left-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-card px-2 py-1 text-[11px] font-extrabold text-accent ring-1 ring-line">
                  VS
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleSelectStyle(axisStep.axis.id, null)}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line bg-bg px-4 py-2.5 text-xs font-semibold text-ink-sub transition active:scale-[0.99] hover:text-accent"
              >
                상관없어 ({balanceFlow.currentPlaces.length}곳 그대로)
              </button>
              <p className="mt-1.5 text-center text-[10px] text-ink-muted">
                주변 후보에 양쪽이 모두 있을 때만 질문이 나와요 · 고르면 그쪽 후보만 남아요
              </p>
            </div>
          )}

          {balanceFlow.stage === 'price' && (
            <div>
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleBackBalance}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1 text-[11px] font-semibold text-ink-sub transition active:scale-95"
                >
                  <ArrowLeft className="h-3 w-3" /> 이전
                </button>
                <p className="flex-1 text-center text-xs font-semibold text-ink-sub">
                  3단계 · 오늘 예산은?
                </p>
                <span className="w-14" />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <PriceChoiceCard
                  title="1만원 이하"
                  subtitle="10,000원 이하 메뉴"
                  count={balanceFlow.priceCounts.under10k}
                  photoKey="gimbap"
                  onClick={() => handleSelectPriceTier('under_10k')}
                />
                <PriceChoiceCard
                  title="1만원대 이상"
                  subtitle="10,000원 초과 메뉴"
                  count={balanceFlow.priceCounts.over10k}
                  photoKey="galbi"
                  onClick={() => handleSelectPriceTier('over_10k')}
                />
              </div>
              <p className="mt-2.5 text-center text-[11px] text-ink-sub">
                가격 정보가 없는 가게는 3단계 필터 결과에서 제외됩니다.
              </p>
            </div>
          )}

          {balanceFlow.stage === 'result' && (
            <div className="rounded-xl bg-accent-soft p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-accent-ink">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>선택 완료: {summaryLabels.join(' → ')}</span>
                </div>
                <span className="shrink-0 text-xs font-extrabold text-accent">
                  {balanceFlow.finalPlaces.length}곳
                </span>
              </div>
              {balanceFlow.skippedPriceFilter && (
                <p className="mt-2 rounded-lg bg-info-soft px-3 py-2 text-[11px] leading-relaxed text-info-ink">
                  가격 정보가 없는 가게만 있어 가격 필터를 건너뛰고 추천합니다
                </p>
              )}
              <div className="mt-2.5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleBackBalance}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-ink-sub underline underline-offset-2"
                >
                  <ArrowLeft className="h-3 w-3" /> 이전 단계
                </button>
                <button
                  type="button"
                  onClick={handleResetBalance}
                  className="text-xs font-semibold text-accent underline underline-offset-2"
                >
                  조건 다시 고르기
                </button>
              </div>
            </div>
          )}

          {summaryLabels.length > 0 && !isBalanceComplete && (
            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-divider pt-3">
              {summaryLabels.map((label) => (
                <span
                  key={label}
                  className="rounded-full bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-sub"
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
            <h2 className="text-sm font-bold text-ink">룰렛 대상 선택</h2>
            <span className="text-[11px] text-ink-muted">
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
              count={
                isBalanceComplete
                  ? balanceFlow.finalPlaces.length
                  : balanceFlow.currentPlaces.length
              }
              onClick={() => setSource('balance')}
            />
          </div>

          {source === 'balance' && balanceFlow.skippedPriceFilter && (
            <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-info-soft px-3.5 py-2.5 text-xs leading-relaxed text-info-ink">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>가격 정보가 없는 가게만 있어 가격 필터를 건너뛰고 추천합니다</span>
            </div>
          )}

          {source === 'balance' &&
            balanceFlow.priceApplied &&
            balanceFlow.excludedUnknownPriceCount > 0 && (
              <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-warn-soft px-3.5 py-2.5 text-xs leading-relaxed text-warn-ink">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <strong>가격 정보가 없는 가게는 제외됨</strong> (현재 조건에서{' '}
                  {balanceFlow.excludedUnknownPriceCount}곳 제외 · <code>전체 주변</code> 또는{' '}
                  <code>내 KEEP</code>에서는 포함돼요)
                </span>
              </div>
            )}
        </section>

        {/* 결과 영역: 미완료 안내 / 0곳 / 1곳 / 2곳 이상(룰렛) */}
        <section aria-label="룰렛 실행 및 결과">
          {source === 'balance' && !isBalanceComplete ? (
            <div className="rounded-2xl border border-dashed border-line bg-card px-5 py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface text-ink-muted">
                <Dices className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-base font-bold text-ink">
                위에서 갈래를 고르면 후보가 모여요
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-sub">
                1단계 갈래 → 2단계 스타일 → 3단계 가격 순서로 좁히면 룰렛 후보가 채워져요.
                <br />
                <strong>전체 주변</strong>이나 <strong>내 KEEP</strong>도 바로 돌려볼 수 있어요.
              </p>
              <div className="mt-5 flex justify-center">
                <button
                  type="button"
                  onClick={() => setSource('all')}
                  className="rounded-full bg-accent px-4 py-2.5 text-xs font-bold text-white"
                >
                  전체 주변으로 돌리기
                </button>
              </div>
            </div>
          ) : targetRestaurants.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-card px-5 py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface text-ink-muted">
                <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-base font-bold text-ink">조건에 맞는 식당이 없어요</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-sub">
                {source === 'keep'
                  ? '아직 KEEP 보관함에 저장된 식당이 없어요. 홈이나 릴스에서 하트를 눌러 저장해 보세요.'
                  : '선택한 조건을 바꾸거나 전체 주변 식당으로 룰렛을 돌려 보세요.'}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {source === 'balance' && (
                  <>
                    <button
                      type="button"
                      onClick={handleBackBalance}
                      className="rounded-full border border-line bg-bg px-4 py-2.5 text-xs font-bold text-ink-sub"
                    >
                      이전 단계
                    </button>
                    <button
                      type="button"
                      onClick={handleResetBalance}
                      className="rounded-full bg-surface px-4 py-2.5 text-xs font-bold text-ink"
                    >
                      조건 다시 고르기
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSource('all')}
                  className="rounded-full bg-accent px-4 py-2.5 text-xs font-bold text-white"
                >
                  전체 주변으로 돌리기
                </button>
              </div>
            </div>
          ) : null}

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
              onSpinningChange={onRouletteSpinningChange}
            />
          )}
        </section>
      </main>
    </div>
  );
}

/* ───────────────────────── 사진 카드 컴포넌트 ───────────────────────── */

function TileImage({ photoKey }: { photoKey: FoodPhotoKey }) {
  return (
    <img
      src={getFoodPhotoPath(photoKey)}
      alt=""
      loading="lazy"
      className="pointer-events-none absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
      onError={(event) => {
        const img = event.currentTarget;
        if (img.dataset.foodPhotoFallback === 'true') return;
        img.dataset.foodPhotoFallback = 'true';
        img.src = DEFAULT_FOOD_PHOTO;
      }}
    />
  );
}

interface FrameTileCardProps {
  label: string;
  count: number;
  photoKey: FoodPhotoKey;
  selected: boolean;
  onClick: () => void;
}

function FrameTileCard({ label, count, photoKey, selected, onClick }: FrameTileCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`group relative flex h-24 flex-col justify-end overflow-hidden rounded-xl border text-left transition active:scale-[0.98] ${
        selected ? 'border-accent ring-2 ring-accent' : 'border-line'
      }`}
    >
      <TileImage photoKey={photoKey} />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/5"
        aria-hidden="true"
      />
      <AiPhotoBadge className="absolute top-1.5 right-1.5 z-10" />
      <div className="relative z-10 p-2.5 text-white">
        <p className="text-sm leading-tight font-bold">{label}</p>
        <p className="mt-0.5 text-[11px] leading-none font-semibold text-white/80">{count}곳</p>
      </div>
    </button>
  );
}

interface VsImageCardProps {
  label: string;
  count: number;
  photoKey: FoodPhotoKey;
  onClick: () => void;
}

function VsImageCard({ label, count, photoKey, onClick }: VsImageCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-xl border border-line text-left transition active:scale-[0.98]"
    >
      <TileImage photoKey={photoKey} />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"
        aria-hidden="true"
      />
      <AiPhotoBadge className="absolute top-1.5 right-1.5 z-10" />
      <div className="relative z-10 p-3 text-white">
        <p className="text-base leading-tight font-bold">{label}</p>
        <p className="mt-1 inline-flex rounded-full bg-white/20 px-2 py-0.5 text-[11px] leading-none font-semibold backdrop-blur-sm">
          {count}곳
        </p>
      </div>
    </button>
  );
}

interface PriceChoiceCardProps {
  title: string;
  subtitle: string;
  count: number;
  photoKey: FoodPhotoKey;
  onClick: () => void;
}

function PriceChoiceCard({ title, subtitle, count, photoKey, onClick }: PriceChoiceCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex h-28 flex-col justify-end overflow-hidden rounded-xl border border-line text-left transition active:scale-[0.98]"
    >
      <TileImage photoKey={photoKey} />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/10"
        aria-hidden="true"
      />
      <AiPhotoBadge className="absolute top-1.5 right-1.5 z-10" />
      <div className="relative z-10 p-3 text-white">
        <p className="text-[11px] font-semibold text-white/80">{count}곳</p>
        <p className="mt-0.5 text-sm leading-tight font-bold">{title}</p>
        <p className="mt-0.5 text-[10px] leading-tight font-medium text-white/75">{subtitle}</p>
      </div>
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
      className={`rounded-xl px-2 py-2.5 text-center transition active:scale-[0.98] ${
        active
          ? 'bg-accent text-white'
          : 'border border-line bg-card text-ink-sub'
      }`}
    >
      <div className="text-xs font-bold">{label}</div>
      <div className={`mt-0.5 text-[11px] font-semibold ${active ? 'text-white/90' : 'text-accent'}`}>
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
    <div className="rounded-2xl border border-line bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-bold text-accent-ink">
          후보가 1곳이라 바로 확정 추천
        </span>
      </div>

      <div className="mt-4 flex items-center gap-3.5">
        <div className="flex shrink-0 flex-col items-center gap-1">
          <FoodPhoto
            restaurant={restaurant}
            loading="eager"
            className="h-18 w-18 shrink-0 rounded-xl object-cover"
          />
          <span className="rounded-full bg-surface px-1.5 py-0.5 text-[9px] font-medium whitespace-nowrap text-ink-muted">
            {AI_PHOTO_BADGE_SHORT}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium text-ink-muted">{restaurant.foodCategory}</p>
          <h3 className="truncate text-lg font-bold text-ink">{restaurant.name}</h3>
          {restaurant.signatureMenu?.trim() && (
            <p className="mt-0.5 truncate text-xs text-ink-sub">
              대표: {restaurant.signatureMenu}
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs">
            <span className="inline-flex items-center gap-0.5 font-semibold text-accent">
              <MapPin className="h-3.5 w-3.5" />
              도보 {restaurant.walkMinutes}분 ({formatDistance(restaurant.distanceMeters)})
            </span>
            {restaurant.price !== null && (
              <span className="font-bold text-ink">
                {restaurant.price.toLocaleString('ko-KR')}원
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onToggleKeep(restaurant.id)}
          className={`flex items-center justify-center gap-1 rounded-lg px-2 py-2.5 text-xs font-bold transition ${
            isKept ? 'bg-heart text-white' : 'bg-surface text-ink-sub hover:text-ink'
          }`}
        >
          <Heart className="h-3.5 w-3.5" fill={isKept ? 'currentColor' : 'none'} />
          {isKept ? 'KEEP됨' : 'KEEP'}
        </button>
        <button
          type="button"
          onClick={() => onSelectRestaurant(restaurant)}
          className="flex items-center justify-center gap-1 rounded-lg bg-accent px-2 py-2.5 text-xs font-bold text-white transition hover:bg-accent-hover"
        >
          <Info className="h-3.5 w-3.5" />
          상세보기
        </button>
        <a
          href={buildNaverMapUrl(restaurant)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-1 rounded-lg bg-[#03C75A] px-2 py-2.5 text-xs font-bold text-white"
        >
          길찾기
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      <div className="mt-3 flex justify-center gap-3 border-t border-divider pt-3 text-xs">
        {isBalanceMode && (
          <button
            type="button"
            onClick={onReset}
            className="font-semibold text-ink-sub underline underline-offset-2"
          >
            조건 다시 고르기
          </button>
        )}
        <button
          type="button"
          onClick={onSwitchToAll}
          className="font-semibold text-accent underline underline-offset-2"
        >
          전체 주변으로 돌리기
        </button>
      </div>
    </div>
  );
}
