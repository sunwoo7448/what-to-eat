import { Heart, MapPin } from 'lucide-react';
import type { RestaurantWithDistance } from '../types';
import { formatDistance } from '../utils/distance';

interface RestaurantCardProps {
  restaurant: RestaurantWithDistance;
  isKept: boolean;
  onSelect: (restaurant: RestaurantWithDistance) => void;
  onToggleKeep: (id: string) => void;
}

export function RestaurantCard({
  restaurant,
  isKept,
  onSelect,
  onToggleKeep,
}: RestaurantCardProps) {
  return (
    <article
      onClick={() => onSelect(restaurant)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(restaurant);
        }
      }}
      role="button"
      tabIndex={0}
      className="flex gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs transition active:scale-[0.99] hover:border-orange-200 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
    >
      <div
        className={`flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl bg-gradient-to-br ${restaurant.gradientClass} text-white shadow-inner`}
        aria-hidden="true"
      >
        <span className="text-3xl leading-none">{restaurant.emoji}</span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                {restaurant.foodCategory}
              </p>
              <h3 className="truncate text-base font-bold text-slate-900 dark:text-zinc-50">
                {restaurant.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onToggleKeep(restaurant.id);
              }}
              aria-label={isKept ? `${restaurant.name} KEEP 해제` : `${restaurant.name} KEEP 저장`}
              aria-pressed={isKept}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition active:scale-90 ${
                isKept
                  ? 'bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-400'
                  : 'bg-slate-100 text-slate-400 hover:text-rose-400 dark:bg-zinc-800 dark:text-zinc-500 dark:hover:text-rose-400'
              }`}
            >
              <Heart className="h-4 w-4" fill={isKept ? 'currentColor' : 'none'} />
            </button>
          </div>

          <p className="mt-1 truncate text-xs text-slate-600 dark:text-zinc-300">
            대표: <span className="font-medium">{restaurant.signatureMenu}</span>
          </p>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-0.5 font-semibold text-orange-600 dark:text-orange-400">
              <MapPin className="h-3.5 w-3.5" />
              도보 {restaurant.walkMinutes}분
            </span>
            <span className="text-slate-400 dark:text-zinc-600">·</span>
            <span className="text-slate-500 dark:text-zinc-400">
              {formatDistance(restaurant.distanceMeters)}
            </span>
          </div>

          {restaurant.price !== null ? (
            <span className="text-xs font-bold text-slate-900 dark:text-zinc-100">
              {restaurant.price.toLocaleString('ko-KR')}원
            </span>
          ) : (
            <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
              가격 미확인
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
