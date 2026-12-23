import type { ImgHTMLAttributes } from 'react';
import type { Restaurant } from '../types';
import { DEFAULT_FOOD_PHOTO, getFoodPhotoForRestaurant } from '../utils/foodPhoto';

type FoodPhotoRestaurant = Pick<Restaurant, 'name' | 'foodCategory' | 'signatureMenu'>;

/** 모든 음식 사진이 AI 생성 유사 사진임을 알리는 공통 문구 */
export const AI_PHOTO_DISCLOSURE = '음식 이해를 위한 유사 사진이며, AI로 생성한 이미지입니다.';
export const AI_PHOTO_LIST_DISCLOSURE = '사진은 음식 이해를 위한 AI 생성 유사 사진입니다.';
export const AI_PHOTO_BADGE_DETAIL = 'AI 생성 이미지';
export const AI_PHOTO_BADGE_SHORT = 'AI 생성 · 유사 사진';

interface AiPhotoBadgeProps {
  /** detail: 상세 시트 사진 배지 · reels: 릴스 사진 배지 · game: 게임/결과 카드 배지 */
  variant?: 'detail' | 'reels' | 'game';
  className?: string;
}

/** 사진 위에 겹쳐 표시하는 작고 절제된 AI 생성 배지 */
export function AiPhotoBadge({ variant = 'game', className = '' }: AiPhotoBadgeProps) {
  const variantClass =
    variant === 'detail'
      ? 'bg-black/60 px-2 py-0.5 text-[10px] text-white'
      : variant === 'reels'
        ? 'bg-black/45 px-2 py-0.5 text-[10px] text-white/90'
        : 'bg-black/45 px-1.5 py-0.5 text-[9px] text-white/90';
  return (
    <span
      className={`pointer-events-none inline-flex shrink-0 select-none items-center rounded-full font-medium whitespace-nowrap ${variantClass} ${className}`}
    >
      {variant === 'detail' ? AI_PHOTO_BADGE_DETAIL : AI_PHOTO_BADGE_SHORT}
    </span>
  );
}

interface FoodPhotoProps
  extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt' | 'onError'> {
  restaurant: FoodPhotoRestaurant;
  /** 기본값은 가게 이름 (`restaurant.name`) */
  alt?: string;
}

/**
 * 카테고리별 로컬 번들 음식 사진(`./food/xxx.jpg`)을 렌더링하는 공용 이미지 요소.
 * - 레이아웃 클래스(`className`)는 호출한 컴포넌트가 그대로 지정합니다.
 * - 이미지 로드 실패 시 `./food/default.jpg`로 1회 안전하게 대체합니다.
 */
export function FoodPhoto({
  restaurant,
  alt,
  loading = 'lazy',
  decoding = 'async',
  ...imgProps
}: FoodPhotoProps) {
  return (
    <img
      {...imgProps}
      src={getFoodPhotoForRestaurant(restaurant)}
      alt={alt ?? restaurant.name}
      loading={loading}
      decoding={decoding}
      onError={(event) => {
        const img = event.currentTarget;
        if (img.dataset.foodPhotoFallback === 'true') return;
        img.dataset.foodPhotoFallback = 'true';
        img.src = DEFAULT_FOOD_PHOTO;
      }}
    />
  );
}
