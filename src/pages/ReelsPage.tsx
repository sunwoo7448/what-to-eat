import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Clock,
  Dices,
  Heart,
  Info,
  MapPin,
  Navigation,
} from 'lucide-react';
import type { RestaurantWithDistance, WalkRadius } from '../types';
import { RADIUS_OPTIONS, formatDistance } from '../utils/distance';
import { buildNaverMapUrl } from '../utils/externalLinks';
import { FoodPhoto } from '../components/FoodPhoto';

interface ReelsPageProps {
  restaurants: RestaurantWithDistance[];
  keptIds: string[];
  radius: WalkRadius;
  onChangeRadius: (radius: WalkRadius) => void;
  onKeepAdd: (id: string) => void;
  onToggleKeep: (id: string) => void;
  onSelectRestaurant: (restaurant: RestaurantWithDistance) => void;
  onOpenRoulette: () => void;
}

export function ReelsPage({
  restaurants,
  keptIds,
  radius,
  onChangeRadius,
  onKeepAdd,
  onToggleKeep,
  onSelectRestaurant,
  onOpenRoulette,
}: ReelsPageProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const lastTapRef = useRef<{ id: string; time: number } | null>(null);
  const burstTimerRef = useRef<number | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [burstRestaurantId, setBurstRestaurantId] = useState<string | null>(null);
  const [burstKey, setBurstKey] = useState(0);

  const keptIdSet = useMemo(() => new Set(keptIds), [keptIds]);

  const reelsRestaurants = useMemo(
    () => restaurants.filter((item) => item.distanceMeters <= radius),
    [restaurants, radius],
  );

  useEffect(() => {
    setActiveIndex(0);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0 });
    }
  }, [radius]);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
    };
  }, []);

  const triggerHeartBurst = (id: string) => {
    onKeepAdd(id);
    setBurstRestaurantId(id);
    setBurstKey((prev) => prev + 1);

    if (burstTimerRef.current !== null) {
      window.clearTimeout(burstTimerRef.current);
    }
    burstTimerRef.current = window.setTimeout(() => {
      setBurstRestaurantId(null);
      burstTimerRef.current = null;
    }, 800);
  };

  const handleCardTap = (id: string) => {
    const now = Date.now();
    const lastTap = lastTapRef.current;
    if (lastTap && lastTap.id === id && now - lastTap.time < 290) {
      lastTapRef.current = null;
      triggerHeartBurst(id);
      return;
    }
    lastTapRef.current = { id, time: now };
  };

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container || container.clientHeight === 0) return;
    const index = Math.round(container.scrollTop / container.clientHeight);
    const clamped = Math.max(0, Math.min(index, Math.max(0, reelsRestaurants.length - 1)));
    if (clamped !== activeIndex) {
      setActiveIndex(clamped);
    }
  };

  const currentRadiusOption = RADIUS_OPTIONS.find((opt) => opt.value === radius);

  if (reelsRestaurants.length === 0) {
    return (
      <main className="flex h-full flex-col items-center justify-center bg-slate-50 px-8 pb-24 text-center dark:bg-zinc-950">
        <span className="text-4xl" aria-hidden="true">
          🎬
        </span>
        <h2 className="mt-3 text-lg font-extrabold text-slate-900 dark:text-zinc-50">
          {currentRadiusOption?.label} ({currentRadiusOption?.distanceLabel}) 이내 식당이 없어요
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
          도보 반경을 넓히면 릴스로 주변 식당을 계속 둘러볼 수 있어요.
        </p>
        <div className="mt-5 flex gap-2">
          {radius < 2000 && (
            <button
              type="button"
              onClick={() => onChangeRadius(2000)}
              className="rounded-full bg-orange-500 px-4 py-2.5 text-xs font-bold text-white"
            >
              30분(2.0km)으로 넓히기
            </button>
          )}
        </div>
      </main>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-zinc-950">
      <header className="pointer-events-none absolute top-0 right-0 left-0 z-20 mx-auto flex max-w-md items-center justify-between gap-2 px-4 pt-4 safe-pt">
        <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-black/45 p-1 backdrop-blur-md">
          {RADIUS_OPTIONS.map((option) => {
            const isSelected = radius === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onChangeRadius(option.value)}
                aria-pressed={isSelected}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                  isSelected ? 'bg-white text-zinc-900 shadow-xs' : 'text-white/85 hover:text-white'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <span className="rounded-full bg-black/45 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-md">
          {activeIndex + 1} / {reelsRestaurants.length}
        </span>
      </header>

      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="no-scrollbar h-full snap-y snap-mandatory overflow-y-scroll overscroll-y-contain"
        aria-label="식당 릴스 피드"
      >
        {reelsRestaurants.map((restaurant, index) => {
          const isKept = keptIdSet.has(restaurant.id);
          const showBurst = burstRestaurantId === restaurant.id;
          const signatureMenu = restaurant.signatureMenu?.trim() ? restaurant.signatureMenu : null;
          const openHours = restaurant.openHours?.trim() ? restaurant.openHours : null;

          return (
            <section
              key={restaurant.id}
              onClick={() => handleCardTap(restaurant.id)}
              className={`relative flex h-full w-full snap-start snap-always select-none flex-col justify-between overflow-hidden bg-gradient-to-br ${restaurant.gradientClass}`}
              aria-label={`${restaurant.name} 릴스 카드`}
            >
              {restaurant.imageUrl ? (
                <img
                  src={restaurant.imageUrl}
                  alt={restaurant.name}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  decoding="async"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                />
              ) : (
                <FoodPhoto
                  restaurant={restaurant}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                />
              )}

              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-black/20 to-black/85"
                aria-hidden="true"
              />

              <div className="pointer-events-none flex flex-1 flex-col items-center justify-center px-8 pt-14 text-center">
                {signatureMenu && (
                  <p className="rounded-full bg-black/45 px-4 py-1.5 text-sm font-bold text-white/95 ring-1 ring-white/20 backdrop-blur-md">
                    {signatureMenu}
                  </p>
                )}
                {index === 0 && (
                  <p className="mt-2.5 text-[11px] font-medium text-white/80 drop-shadow-xs">
                    화면을 두 번 탭하면 KEEP에 저장돼요
                  </p>
                )}
              </div>

              {showBurst && (
                <div
                  key={burstKey}
                  className="animate-heart-burst pointer-events-none absolute top-1/2 left-1/2 z-20"
                  aria-hidden="true"
                >
                  <Heart
                    className="h-28 w-28 text-rose-500 drop-shadow-[0_10px_28px_rgba(244,63,94,0.65)]"
                    fill="currentColor"
                  />
                </div>
              )}

              <div className="relative z-10 flex items-end justify-between gap-3 px-4 pb-24">
                <div className="min-w-0 flex-1 text-white">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-xs">
                      {restaurant.foodCategory}
                    </span>
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-black/35 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-xs">
                      <MapPin className="h-3 w-3 text-orange-300" />
                      도보 {restaurant.walkMinutes}분 · {formatDistance(restaurant.distanceMeters)}
                    </span>
                  </div>

                  <h2 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight drop-shadow-xs">
                    {restaurant.name}
                  </h2>

                  {(signatureMenu || restaurant.price !== null) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                      {signatureMenu && (
                        <span className="font-semibold text-white/95">{signatureMenu}</span>
                      )}
                      {restaurant.price !== null && (
                        <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[11px] font-bold">
                          {restaurant.price.toLocaleString('ko-KR')}원
                        </span>
                      )}
                    </div>
                  )}

                  {openHours && (
                    <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-white/85">
                      <Clock className="h-3 w-3 shrink-0" />
                      <span>{openHours}</span>
                    </p>
                  )}

                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-white/90">
                    {restaurant.description}
                  </p>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {restaurant.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="text-[11px] font-semibold text-white/80"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>

                  {index < reelsRestaurants.length - 1 && (
                    <div className="mt-3 inline-flex items-center gap-1 text-[10px] font-medium text-white/70">
                      <ChevronDown className="h-3 w-3" />
                      위로 쓸어 다음 식당 보기
                    </div>
                  )}
                </div>

                <div
                  className="flex shrink-0 flex-col items-center gap-3.5"
                  onClick={(event) => event.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onToggleKeep(restaurant.id)}
                    aria-label={isKept ? `${restaurant.name} KEEP 해제` : `${restaurant.name} KEEP 저장`}
                    aria-pressed={isKept}
                    className="flex flex-col items-center gap-1 text-white"
                  >
                    <span
                      className={`flex h-12 w-12 items-center justify-center rounded-full backdrop-blur-md transition active:scale-90 ${
                        isKept
                          ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/40'
                          : 'bg-black/35 text-white ring-1 ring-white/25 hover:bg-black/50'
                      }`}
                    >
                      <Heart className="h-6 w-6" fill={isKept ? 'currentColor' : 'none'} />
                    </span>
                    <span className="text-[10px] font-bold drop-shadow-xs">
                      {isKept ? 'KEEP됨' : 'KEEP'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectRestaurant(restaurant)}
                    aria-label={`${restaurant.name} 상세정보 보기`}
                    className="flex flex-col items-center gap-1 text-white"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/35 text-white ring-1 ring-white/25 backdrop-blur-md transition active:scale-90 hover:bg-black/50">
                      <Info className="h-5 w-5" />
                    </span>
                    <span className="text-[10px] font-bold drop-shadow-xs">상세정보</span>
                  </button>

                  <a
                    href={buildNaverMapUrl(restaurant)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${restaurant.name} 네이버 지도 길찾기`}
                    className="flex flex-col items-center gap-1 text-white"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#03C75A] text-white shadow-md transition active:scale-90 hover:brightness-95">
                      <Navigation className="h-5 w-5" />
                    </span>
                    <span className="text-[10px] font-bold drop-shadow-xs">길찾기</span>
                  </a>

                  <button
                    type="button"
                    onClick={onOpenRoulette}
                    aria-label="룰렛 탭으로 이동"
                    className="flex flex-col items-center gap-1 text-white"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-500 text-white shadow-md transition active:scale-90 hover:bg-orange-400">
                      <Dices className="h-5 w-5" />
                    </span>
                    <span className="text-[10px] font-bold drop-shadow-xs">룰렛</span>
                  </button>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
