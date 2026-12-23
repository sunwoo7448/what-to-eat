import { Heart, MapPin } from 'lucide-react';
import type { RestaurantWithDistance } from '../types';
import { formatDistance } from '../utils/distance';
import { FoodPhoto } from './FoodPhoto';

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
  const signatureMenu = restaurant.signatureMenu?.trim() ? restaurant.signatureMenu : null;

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
      className="flex gap-3.5 py-3.5 transition active:opacity-75"
    >
      <FoodPhoto
        restaurant={restaurant}
        loading="lazy"
        decoding="async"
        className="h-[76px] w-[76px] shrink-0 rounded-xl object-cover"
      />

      <div className="flex min-h-[76px] min-w-0 flex-1 flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-ink-muted">{restaurant.foodCategory}</p>
              <h3 className="truncate text-[15px] leading-snug font-bold text-ink">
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
                  ? 'bg-heart-soft text-heart'
                  : 'text-ink-muted hover:text-heart'
              }`}
            >
              <Heart className="h-4 w-4" fill={isKept ? 'currentColor' : 'none'} />
            </button>
          </div>

          {signatureMenu && (
            <p className="mt-0.5 truncate text-xs text-ink-sub">
              대표: <span className="font-medium text-ink-sub">{signatureMenu}</span>
            </p>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-0.5 font-semibold text-accent">
              <MapPin className="h-3.5 w-3.5" />
              도보 {restaurant.walkMinutes}분
            </span>
            <span className="text-ink-muted">·</span>
            <span className="text-ink-sub">{formatDistance(restaurant.distanceMeters)}</span>
          </div>

          {restaurant.price !== null && (
            <span className="text-xs font-bold text-ink">
              {restaurant.price.toLocaleString('ko-KR')}원
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
