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
import { AiPhotoBadge, AI_PHOTO_DISCLOSURE, FoodPhoto } from './FoodPhoto';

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
      className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-black/45"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-sheet-title"
    >
      <div
        className="max-h-[92dvh] w-full max-w-md animate-sheet-up overflow-y-auto rounded-t-2xl bg-card safe-pb"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex justify-center bg-card pt-2.5 pb-1.5">
          <div className="h-1 w-9 rounded-full bg-line" />
        </div>

        <div className="px-5 pb-5">
          <div className="relative flex h-36 items-center justify-between overflow-hidden rounded-xl bg-surface p-4 text-white">
            <FoodPhoto
              restaurant={restaurant}
              loading="eager"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-black/25"
              aria-hidden="true"
            />
            <AiPhotoBadge variant="detail" className="absolute right-2 bottom-2 z-10" />
            <div className="relative z-10 flex min-w-0 items-center gap-3.5">
              <div className="min-w-0">
                <p className="text-xs font-medium text-white/80">{restaurant.foodCategory}</p>
                <h2 id="detail-sheet-title" className="truncate text-lg font-bold">
                  {restaurant.name}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="상세 창 닫기"
              className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/30 text-white transition hover:bg-black/50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-ink-sub">{restaurant.description}</p>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {restaurant.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-ink-sub"
              >
                #{tag}
              </span>
            ))}
          </div>

          <div className="mt-4 space-y-2.5 rounded-xl border border-line bg-surface/60 p-3.5 text-sm">
            <InfoRow
              icon={<Navigation className="h-4 w-4 text-accent" />}
              label="거리 / 도보"
              value={`${formatDistance(restaurant.distanceMeters)} · 도보 약 ${restaurant.walkMinutes}분 (67m/분 기준)`}
            />
            <InfoRow
              icon={<MapPin className="h-4 w-4 text-ink-muted" />}
              label="주소"
              value={restaurant.address}
            />
            {signatureMenu && (
              <InfoRow
                icon={<UtensilsCrossed className="h-4 w-4 text-ink-muted" />}
                label="대표 메뉴"
                value={signatureMenu}
              />
            )}
            {priceDisplay && (
              <InfoRow
                icon={<ReceiptText className="h-4 w-4 text-ink-muted" />}
                label="대표 가격"
                value={priceDisplay}
              />
            )}
            {hoursDisplay && (
              <InfoRow
                icon={<Clock className="h-4 w-4 text-ink-muted" />}
                label="영업시간"
                value={hoursDisplay}
              />
            )}
            {menuListDisplay && (
              <InfoRow
                icon={<ReceiptText className="h-4 w-4 text-ink-muted" />}
                label="전체 메뉴판"
                value={menuListDisplay}
              />
            )}
          </div>

          {hasMissingDetailInfo && (
            <p className="mt-3.5 px-1 text-center text-[11px] leading-relaxed text-ink-muted">
              {restaurant.kakaoPlaceUrl
                ? '대표 메뉴·가격은 구글·네이버, 영업시간·전체 메뉴판은 카카오맵에서 확인할 수 있어요.'
                : '대표 메뉴·가격·영업시간은 네이버 지도·구글에서 확인할 수 있어요.'}
            </p>
          )}

          <p className="mt-2.5 px-1 text-center text-[11px] leading-relaxed text-ink-muted">
            {AI_PHOTO_DISCLOSURE}
          </p>

          <div className="mt-4 grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => onToggleKeep(restaurant.id)}
              className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition active:scale-[0.99] ${
                isKept
                  ? 'bg-heart text-white'
                  : 'bg-accent text-white hover:bg-accent-hover'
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
                className="flex items-center justify-center gap-1.5 rounded-xl bg-[#03C75A] px-3 py-3 text-xs font-bold text-white transition active:scale-[0.99] hover:brightness-95"
              >
                네이버 지도에서 보기
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
              <a
                href={buildGoogleSearchUrl(restaurant)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-xl border border-line bg-bg px-3 py-3 text-xs font-bold text-ink transition active:scale-[0.99]"
              >
                구글에서 검색하기
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
              {restaurant.kakaoPlaceUrl && (
                <a
                  href={restaurant.kakaoPlaceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="col-span-2 flex flex-col items-center justify-center gap-0.5 rounded-xl bg-[#FEE500] px-3 py-2.5 text-xs font-bold text-[#3C1E1E] transition active:scale-[0.99] hover:brightness-95"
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
      <span className="w-18 shrink-0 text-xs font-medium text-ink-muted">{label}</span>
      <span className="flex-1 text-xs leading-relaxed font-medium text-ink">{value}</span>
    </div>
  );
}
