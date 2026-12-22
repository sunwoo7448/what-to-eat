import {
  Clock,
  ExternalLink,
  Heart,
  MapPin,
  Navigation,
  ReceiptText,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { RestaurantWithDistance } from '../types';
import { formatDistance } from '../utils/distance';
import { buildGoogleSearchUrl, buildNaverMapUrl } from '../utils/externalLinks';
import { FoodPhoto } from './FoodPhoto';

interface DetailSheetProps {
  restaurant: RestaurantWithDistance | null;
  isKept: boolean;
  onClose: () => void;
  onToggleKeep: (id: string) => void;
}

export function DetailSheet({ restaurant, isKept, onClose, onToggleKeep }: DetailSheetProps) {
  if (!restaurant) return null;

  const signatureMenu = restaurant.signatureMenu?.trim() ? restaurant.signatureMenu : null;

  const priceDisplay =
    restaurant.price !== null
      ? `${restaurant.price.toLocaleString('ko-KR')}원${restaurant.priceNote ? ` (${restaurant.priceNote})` : ''}`
      : null;

  const hoursDisplay = restaurant.openHours?.trim() ? restaurant.openHours : null;

  const menuListDisplay =
    restaurant.menuItems && restaurant.menuItems.length > 0
      ? restaurant.menuItems.join(', ')
      : null;

  const hasMissingDetailInfo =
    signatureMenu === null || priceDisplay === null || hoursDisplay === null || menuListDisplay === null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[1px] animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-sheet-title"
    >
      <div
        className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl bg-white shadow-2xl animate-sheet-up safe-pb dark:bg-zinc-900 dark:ring-1 dark:ring-zinc-800"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex justify-center bg-white pt-2.5 pb-1.5 dark:bg-zinc-900">
          <div className="h-1.5 w-10 rounded-full bg-slate-200 dark:bg-zinc-700" />
        </div>

        <div className="px-5 pb-5">
          <div
            className={`relative flex items-center justify-between overflow-hidden rounded-2xl bg-gradient-to-br ${restaurant.gradientClass} p-4 text-white`}
          >
            <FoodPhoto
              restaurant={restaurant}
              loading="eager"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/70 via-black/45 to-black/55"
              aria-hidden="true"
            />
            <div className="relative z-10 flex items-center gap-3.5 min-w-0">
              <div className="min-w-0">
                <p className="text-xs font-medium text-white/85">{restaurant.foodCategory}</p>
                <h2 id="detail-sheet-title" className="truncate text-lg font-extrabold">
                  {restaurant.name}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="상세 창 닫기"
              className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/25 text-white transition hover:bg-black/40"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-zinc-300">
            {restaurant.description}
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {restaurant.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
              >
                #{tag}
              </span>
            ))}
          </div>

          <div className="mt-4 space-y-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-sm dark:border-zinc-800 dark:bg-zinc-800/50">
            <InfoRow
              icon={<Navigation className="h-4 w-4 text-orange-500 dark:text-orange-400" />}
              label="거리 / 도보"
              value={`${formatDistance(restaurant.distanceMeters)} · 도보 약 ${restaurant.walkMinutes}분 (67m/분 기준)`}
            />
            <InfoRow
              icon={<MapPin className="h-4 w-4 text-slate-500 dark:text-zinc-400" />}
              label="주소"
              value={restaurant.address}
            />
            {signatureMenu && (
              <InfoRow
                icon={<UtensilsCrossed className="h-4 w-4 text-slate-500 dark:text-zinc-400" />}
                label="대표 메뉴"
                value={signatureMenu}
              />
            )}
            {priceDisplay && (
              <InfoRow
                icon={<ReceiptText className="h-4 w-4 text-slate-500 dark:text-zinc-400" />}
                label="대표 가격"
                value={priceDisplay}
              />
            )}
            {hoursDisplay && (
              <InfoRow
                icon={<Clock className="h-4 w-4 text-slate-500 dark:text-zinc-400" />}
                label="영업시간"
                value={hoursDisplay}
              />
            )}
            {menuListDisplay && (
              <InfoRow
                icon={<ReceiptText className="h-4 w-4 text-slate-500 dark:text-zinc-400" />}
                label="전체 메뉴판"
                value={menuListDisplay}
              />
            )}
          </div>

          {hasMissingDetailInfo && (
            <p className="mt-3.5 px-1 text-center text-[11px] leading-relaxed text-slate-400 dark:text-zinc-500">
              {restaurant.kakaoPlaceUrl
                ? '대표 메뉴·가격은 구글·네이버, 영업시간·전체 메뉴판은 카카오맵에서 확인할 수 있어요.'
                : '대표 메뉴·가격·영업시간은 네이버 지도·구글에서 확인할 수 있어요.'}
            </p>
          )}

          <div className="mt-4 grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => onToggleKeep(restaurant.id)}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold transition active:scale-[0.99] ${
                isKept
                  ? 'bg-rose-500 text-white hover:bg-rose-600'
                  : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white'
              }`}
            >
              <Heart className="h-4 w-4" fill={isKept ? 'currentColor' : 'none'} />
              {isKept ? 'KEEP 보관함에 저장됨 (누르면 해제)' : 'KEEP 보관함에 저장하기'}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <a
                href={buildNaverMapUrl(restaurant)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-[#03C75A] px-3 py-3 text-xs font-bold text-white transition active:scale-[0.99] hover:brightness-95"
              >
                네이버 지도에서 보기
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
              <a
                href={buildGoogleSearchUrl(restaurant)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-3 text-xs font-bold text-slate-800 transition active:scale-[0.99] hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
              >
                구글에서 검색하기
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
              {restaurant.kakaoPlaceUrl && (
                <a
                  href={restaurant.kakaoPlaceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="col-span-2 flex flex-col items-center justify-center gap-0.5 rounded-2xl bg-[#FEE500] px-3 py-2.5 text-xs font-bold text-[#3C1E1E] transition active:scale-[0.99] hover:brightness-95"
                >
                  <span className="inline-flex items-center gap-1.5">
                    카카오맵에서 보기
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </span>
                  <span className="text-[10px] font-semibold text-[#3C1E1E]/70">
                    메뉴·가격·영업시간 확인
                  </span>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface InfoRowProps {
  icon: React.ReactNode;
  label: string;
  value: string;
}

function InfoRow({ icon, label, value }: InfoRowProps) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span className="w-18 shrink-0 text-xs font-medium text-slate-500 dark:text-zinc-400">
        {label}
      </span>
      <span className="flex-1 text-xs leading-relaxed font-medium text-slate-800 dark:text-zinc-100">
        {value}
      </span>
    </div>
  );
}
