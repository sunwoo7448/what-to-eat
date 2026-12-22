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

  const hasUnknownInfo =
    restaurant.price === null || restaurant.openHours === null || !restaurant.menuItems?.length;

  const priceDisplay =
    restaurant.price !== null
      ? `${restaurant.price.toLocaleString('ko-KR')}원${restaurant.priceNote ? ` (${restaurant.priceNote})` : ''}`
      : '미확인';

  const hoursDisplay = restaurant.openHours?.trim() ? restaurant.openHours : '미확인';

  const menuListDisplay =
    restaurant.menuItems && restaurant.menuItems.length > 0
      ? restaurant.menuItems.join(', ')
      : '미확인';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[1px] animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-sheet-title"
    >
      <div
        className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-t-3xl bg-white shadow-2xl animate-sheet-up safe-pb dark:bg-zinc-900 dark:ring-1 dark:ring-zinc-800"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex justify-center bg-white pt-3 pb-2 dark:bg-zinc-900">
          <div className="h-1.5 w-10 rounded-full bg-slate-200 dark:bg-zinc-700" />
        </div>

        <div className="px-5 pb-6">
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

          <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-zinc-300">
            {restaurant.description}
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {restaurant.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
              >
                #{tag}
              </span>
            ))}
          </div>

          <div className="mt-5 space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm dark:border-zinc-800 dark:bg-zinc-800/50">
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
            <InfoRow
              icon={<UtensilsCrossed className="h-4 w-4 text-slate-500 dark:text-zinc-400" />}
              label="대표 메뉴"
              value={restaurant.signatureMenu}
            />
            <InfoRow
              icon={<ReceiptText className="h-4 w-4 text-slate-500 dark:text-zinc-400" />}
              label="대표 가격"
              value={priceDisplay}
              isUnknown={restaurant.price === null}
            />
            <InfoRow
              icon={<Clock className="h-4 w-4 text-slate-500 dark:text-zinc-400" />}
              label="영업시간"
              value={hoursDisplay}
              isUnknown={hoursDisplay === '미확인'}
            />
            <InfoRow
              icon={<ReceiptText className="h-4 w-4 text-slate-500 dark:text-zinc-400" />}
              label="전체 메뉴판"
              value={menuListDisplay}
              isUnknown={menuListDisplay === '미확인'}
            />
          </div>

          {hasUnknownInfo && (
            <p className="mt-3 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              비어 있는 정보는 추측하지 않고 <strong>미확인</strong>으로 표시했습니다. 실제
              메뉴·가격·영업시간은 아래 버튼으로 직접 확인해 주세요.
            </p>
          )}

          <div className="mt-5 grid grid-cols-1 gap-2.5">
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

            <div className="grid grid-cols-2 gap-2.5">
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
                  className="col-span-2 flex items-center justify-center gap-1.5 rounded-2xl bg-[#FEE500] px-3 py-3 text-xs font-bold text-[#3C1E1E] transition active:scale-[0.99] hover:brightness-95"
                >
                  카카오맵에서 보기
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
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
  isUnknown?: boolean;
}

function InfoRow({ icon, label, value, isUnknown = false }: InfoRowProps) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span className="w-18 shrink-0 text-xs font-medium text-slate-500 dark:text-zinc-400">
        {label}
      </span>
      <span
        className={`flex-1 text-xs leading-relaxed font-medium ${
          isUnknown ? 'text-amber-700 dark:text-amber-300' : 'text-slate-800 dark:text-zinc-100'
        }`}
      >
        {value}
      </span>
    </div>
  );
}
