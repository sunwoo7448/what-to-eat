import { useEffect, useMemo, useRef, useState } from 'react';
import { Dices, ExternalLink, Heart, Info, MapPin, RotateCcw } from 'lucide-react';
import type { RestaurantWithDistance } from '../types';
import { formatDistance } from '../utils/distance';
import { buildNaverMapUrl } from '../utils/externalLinks';
import { getFoodPhotoForRestaurant } from '../utils/foodPhoto';
import { AI_PHOTO_BADGE_SHORT, FoodPhoto } from './FoodPhoto';

interface RouletteWheelProps {
  restaurants: RestaurantWithDistance[];
  keptIds: string[];
  onSelectRestaurant: (restaurant: RestaurantWithDistance) => void;
  onToggleKeep: (id: string) => void;
  /** 룰렛 회전 상태가 바뀔 때 알려줍니다 (회전 중 탭 스와이프 잠금용). */
  onSpinningChange?: (spinning: boolean) => void;
}

/** 쨍한 원색 대신 차분하고 세련된 톤의 룰렛 팔레트 (흰 글자 대비 확보) */
const SLICE_COLORS = [
  '#C2705B',
  '#C99A5B',
  '#7E9A7B',
  '#5F7FA6',
  '#9C7A9E',
  '#5F9A94',
  '#B38B6D',
  '#7C8BB8',
  '#B57882',
  '#8A9A8E',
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
          className="pointer-events-none absolute top-1 left-1/2 z-20 -translate-x-1/2"
          aria-hidden="true"
        >
          <div className="h-0 w-0 border-x-[10px] border-t-[18px] border-x-transparent border-t-ink" />
        </div>

        <div className="relative h-72 w-72 rounded-full bg-card p-2 ring-1 ring-line">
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
                    stroke="var(--card)"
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
                    stroke="var(--card)"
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

            <circle
              cx="140"
              cy="140"
              r="24"
              fill="var(--card)"
              stroke="var(--border)"
              strokeWidth="2"
            />
            <text
              x="140"
              y="140"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11"
              fontWeight="800"
              fill="var(--text)"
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
        className="mt-4 flex w-full max-w-xs items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3.5 text-sm font-bold text-white transition active:scale-[0.98] hover:bg-accent-hover disabled:opacity-70"
      >
        {isSpinning ? (
          <>
            <RotateCcw className="h-4 w-4 animate-spin" />
            회전 중...
          </>
        ) : (
          <>
            <Dices className="h-4 w-4" />
            {winner ? '다시 돌리기' : '룰렛 돌리기'}
          </>
        )}
      </button>

      {winner && (
        <div className="mt-5 w-full animate-fade-in rounded-2xl border border-line bg-card p-4">
          <div className="flex items-center gap-1.5 text-xs font-bold text-accent">
            <Dices className="h-4 w-4" />
            오늘의 당첨 식당
          </div>

          <div className="mt-3 flex items-center gap-3.5">
            <div className="flex shrink-0 flex-col items-center gap-1">
              <FoodPhoto
                restaurant={winner}
                loading="eager"
                className="h-16 w-16 shrink-0 rounded-xl object-cover"
              />
              <span className="rounded-full bg-surface px-1.5 py-0.5 text-[9px] font-medium whitespace-nowrap text-ink-muted">
                {AI_PHOTO_BADGE_SHORT}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-ink-muted">{winner.foodCategory}</p>
              <h3 className="truncate text-lg font-bold text-ink">{winner.name}</h3>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span className="inline-flex items-center gap-0.5 font-semibold text-accent">
                  <MapPin className="h-3.5 w-3.5" />
                  도보 {winner.walkMinutes}분 ({formatDistance(winner.distanceMeters)})
                </span>
                {winner.price !== null && (
                  <span className="font-bold text-ink">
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
              className={`flex items-center justify-center gap-1 rounded-lg px-2 py-2.5 text-xs font-bold transition ${
                isWinnerKept
                  ? 'bg-heart text-white'
                  : 'bg-surface text-ink-sub hover:text-ink'
              }`}
            >
              <Heart className="h-3.5 w-3.5" fill={isWinnerKept ? 'currentColor' : 'none'} />
              {isWinnerKept ? 'KEEP됨' : 'KEEP'}
            </button>
            <button
              type="button"
              onClick={() => onSelectRestaurant(winner)}
              className="flex items-center justify-center gap-1 rounded-lg bg-accent px-2 py-2.5 text-xs font-bold text-white transition hover:bg-accent-hover"
            >
              <Info className="h-3.5 w-3.5" />
              상세보기
            </button>
            <a
              href={buildNaverMapUrl(winner)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1 rounded-lg bg-[#03C75A] px-2 py-2.5 text-xs font-bold text-white"
            >
              길찾기
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}

      <div className="mt-4 w-full">
        <p className="mb-2 text-[11px] font-semibold text-ink-muted">후보 목록 ({count}곳)</p>
        <div className="flex flex-wrap gap-1.5">
          {restaurants.map((restaurant) => (
            <button
              key={restaurant.id}
              type="button"
              onClick={() => onSelectRestaurant(restaurant)}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1 text-[11px] font-medium text-ink-sub transition hover:border-accent"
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
