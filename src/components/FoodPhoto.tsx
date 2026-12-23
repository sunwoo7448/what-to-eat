import type { ImgHTMLAttributes } from 'react';
import type { Restaurant } from '../types';
import { DEFAULT_FOOD_PHOTO, getFoodPhotoForRestaurant } from '../utils/foodPhoto';

type FoodPhotoRestaurant = Pick<Restaurant, 'name' | 'foodCategory' | 'signatureMenu'>;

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
