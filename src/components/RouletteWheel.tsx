import { useEffect, useMemo, useRef, useState } from 'react';
import { Dices, ExternalLink, Heart, Info, MapPin, RotateCcw, Sparkles } from 'lucide-react';
import type { RestaurantWithDistance } from '../types';
import { formatDistance } from '../utils/distance';
import { buildNaverMapUrl } from '../utils/externalLinks';
import { getFoodPhotoForRestaurant } from '../utils/foodPhoto';
import { FoodPhoto } from './FoodPhoto';

interface RouletteWheelProps {
  restaurants: RestaurantWithDistance[];
  keptIds: string[];
  onSelectRestaurant: (restaurant: RestaurantWithDistance) => void;
  onToggleKeep: (id: string) => void;
  /** 룰렛 회전 상태가 바뀔 때 알려줍니다 (회전 중 탭 스와이프 잠금용). */
  onSpinningChange?: (spinning: boolean) => void;
}

const SLICE_COLORS = [
  '#f97316',
  '#fb7185',
  '#f59e0b',
  '#10b981',
  '#06b6d4',
  '#6366f1',
  '#ec4899',
  '#84cc16',
  '#ef4444',
  '#14b8a6',
];

const SPIN_DURATION_MS = 3600;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildSlicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
}

function shortenName(name: string, maxLen: number): string {
  const compact = name.replace(/\s+/g, '');
  if (compact.length <= maxLen) return compact;
  return `${compact.slice(0, maxLen - 1)}…`;
}

export function RouletteWheel({
  restaurants,
  keptIds,
  onSelectRestaurant,
  onToggleKeep,
  onSpinningChange,
}: RouletteWheelProps) {
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState<RestaurantWithDistance | null>(null);
  const timerRef = useRef<number | null>(null);
  const onSpinningChangeRef = useRef(onSpinningChange);
  onSpinningChangeRef.current = onSpinningChange;

  const poolKey = useMemo(() => restaurants.map((r) => r.id).join(','), [restaurants]);

  useEffect(() => {
    onSpinningChangeRef.current?.(isSpinning);
    return () => {
      if (isSpinning) onSpinningChangeRef.current?.(false);
    };
  }, [isSpinning]);

  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsSpinning(false);
    setWinner(null);
    setRotation(0);
  }, [poolKey]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const count = restaurants.length;
  const sliceAngle = count > 0 ? 360 / count : 360;
  const showSliceText = count <= 10;
  const ringRadius = count > 12 ? 105 : 96;
  // 슬라이스 호 길이에 맞춰 원형 음식 사진 지름을 조절합니다(6~17px).
  const thumbRadius = Math.max(
    6,
    Math.min(17, ((2 * Math.PI * ringRadius) / Math.max(count, 1)) * 0.36),
  );

  const handleSpin = () => {
    if (isSpinning || count < 2) return;

    const winnerIndex = Math.floor(Math.random() * count);
    const chosen = restaurants[winnerIndex];
    const centerAngle = (winnerIndex + 0.5) * sliceAngle;
    const desiredMod = (360 - centerAngle + 360) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const extraSpins = 5 * 360;

    setWinner(null);
    setIsSpinning(true);
    setRotation((prev) => prev + extraSpins + delta);

    timerRef.current = window.setTimeout(() => {
      setIsSpinning(false);
      setWinner(chosen);
      timerRef.current = null;
    }, SPIN_DURATION_MS);
  };

  if (count === 0) return null;

  const isWinnerKept = winner ? keptIds.includes(winner.id) : false;

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex items-center justify-center pt-4 pb-2">
        {/* 12시 방향 고정 당첨 화살표 */}
        <div
          className="pointer-events-none absolute top-1 left-1/2 z-20 -translate-x-1/2 drop-shadow-md"
          aria-hidden="true"
        >
          <div className="h-0 w-0 border-x-[11px] border-t-[20px] border-x-transparent border-t-slate-900 dark:border-t-white" />
        </div>

        <div className="relative h-72 w-72 rounded-full bg-white p-2 shadow-xl ring-4 ring-slate-200 dark:bg-zinc-900 dark:ring-zinc-700">
          <svg
            viewBox="0 0 280 280"
            className="h-full w-full"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: isSpinning
                ? `transform ${SPIN_DURATION_MS}ms cubic-bezier(0.14, 0.86, 0.22, 1)`
                : 'none',
            }}
            role="img"
            aria-label={`식당 ${count}곳 랜덤 룰렛 원판`}
          >
            <defs>
              {restaurants.map((restaurant, index) => {
                const midAngle = (index + 0.5) * sliceAngle;
                const pos = polarToCartesian(140, 140, ringRadius, midAngle);
                return (
                  <clipPath id={`roulette-food-clip-${index}`} key={restaurant.id}>
                    <circle cx={pos.x} cy={pos.y} r={thumbRadius} />
                  </clipPath>
                );
              })}
            </defs>

            {restaurants.map((restaurant, index) => {
              const startAngle = index * sliceAngle;
              const endAngle = startAngle + sliceAngle;
              const midAngle = startAngle + sliceAngle / 2;
              const color = SLICE_COLORS[index % SLICE_COLORS.length];

              const thumbPos = polarToCartesian(140, 140, ringRadius, midAngle);
              const textPos = polarToCartesian(140, 140, 66, midAngle);

              return (
                <g key={restaurant.id}>
                  <path
                    d={buildSlicePath(140, 140, 134, startAngle, endAngle)}
                    fill={color}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <image
                    href={getFoodPhotoForRestaurant(restaurant)}
                    x={thumbPos.x - thumbRadius}
                    y={thumbPos.y - thumbRadius}
                    width={thumbRadius * 2}
                    height={thumbRadius * 2}
                    preserveAspectRatio="xMidYMid slice"
                    clipPath={`url(#roulette-food-clip-${index})`}
                  />
                  <circle
                    cx={thumbPos.x}
                    cy={thumbPos.y}
                    r={thumbRadius}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                  {showSliceText && (
                    <text
                      x={textPos.x}
                      y={textPos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#ffffff"
                      fontSize="10"
                      fontWeight="700"
                      transform={`rotate(${midAngle - 90}, ${textPos.x}, ${textPos.y})`}
                    >
                      {shortenName(restaurant.name, count <= 5 ? 7 : 5)}
                    </text>
                  )}
                </g>
              );
            })}

            <circle cx="140" cy="140" r="24" fill="#ffffff" stroke="#e2e8f0" strokeWidth="3" />
            <text
              x="140"
              y="140"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11"
              fontWeight="800"
              fill="#0f172a"
            >
              {count}곳
            </text>
          </svg>
        </div>
      </div>

      <button
        type="button"
        onClick={handleSpin}
        disabled={isSpinning}
        className="mt-4 flex w-full max-w-xs items-center justify-center gap-2 rounded-2xl bg-orange-500 px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-orange-500/25 transition active:scale-[0.98] hover:bg-orange-600 disabled:opacity-70"
      >
        {isSpinning ? (
          <>
            <RotateCcw className="h-4 w-4 animate-spin" />
            두근두근 회전 중...
          </>
        ) : (
          <>
            <Dices className="h-4 w-4" />
            {winner ? '다시 룰렛 돌리기' : '룰렛 돌리기!'}
          </>
        )}
      </button>

      {winner && (
        <div className="mt-5 w-full rounded-3xl border border-orange-200 bg-white p-4 shadow-md animate-fade-in dark:border-orange-500/40 dark:bg-zinc-900">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-orange-600 dark:text-orange-400">
            <Sparkles className="h-4 w-4" />
            오늘의 당첨 식당!
          </div>

          <div className="mt-3 flex items-center gap-3.5">
            <FoodPhoto
              restaurant={winner}
              loading="eager"
              className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-inner"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                {winner.foodCategory}
              </p>
              <h3 className="truncate text-lg font-extrabold text-slate-900 dark:text-zinc-50">
                {winner.name}
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span className="inline-flex items-center gap-0.5 font-semibold text-orange-600 dark:text-orange-400">
                  <MapPin className="h-3.5 w-3.5" />
                  도보 {winner.walkMinutes}분 ({formatDistance(winner.distanceMeters)})
                </span>
                {winner.price !== null && (
                  <span className="font-bold text-slate-800 dark:text-zinc-200">
                    {winner.price.toLocaleString('ko-KR')}원
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onToggleKeep(winner.id)}
              className={`flex items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-xs font-bold transition ${
                isWinnerKept
                  ? 'bg-rose-500 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-200'
              }`}
            >
              <Heart className="h-3.5 w-3.5" fill={isWinnerKept ? 'currentColor' : 'none'} />
              {isWinnerKept ? 'KEEP됨' : 'KEEP'}
            </button>
            <button
              type="button"
              onClick={() => onSelectRestaurant(winner)}
              className="flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-2 py-2.5 text-xs font-bold text-white dark:bg-zinc-100 dark:text-zinc-900"
            >
              <Info className="h-3.5 w-3.5" />
              상세보기
            </button>
            <a
              href={buildNaverMapUrl(winner)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1 rounded-xl bg-[#03C75A] px-2 py-2.5 text-xs font-bold text-white"
            >
              길찾기
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}

      <div className="mt-4 w-full">
        <p className="mb-2 text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
          후보 목록 ({count}곳)
        </p>
        <div className="flex flex-wrap gap-1.5">
          {restaurants.map((restaurant) => (
            <button
              key={restaurant.id}
              type="button"
              onClick={() => onSelectRestaurant(restaurant)}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-orange-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
            >
              <FoodPhoto
                restaurant={restaurant}
                className="h-4 w-4 shrink-0 rounded-full object-cover"
              />
              <span>{restaurant.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
