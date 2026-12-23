import { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Heart, Loader2, MapPin, Plus, RefreshCw, Trash2, X } from 'lucide-react';

/** 홈 추천 목록을 한 번에 렌더링하는 기본 개수(무한 스크롤·더 보기 시 이 단위로 증가). */
const PAGE_SIZE = 30;
import { CategoryModal } from '../components/CategoryModal';
import { FoodPhoto } from '../components/FoodPhoto';
import { Portal } from '../components/Portal';
import { RestaurantCard } from '../components/RestaurantCard';
import type { Category, LocationState, RestaurantWithDistance, WalkRadius } from '../types';
import { RADIUS_OPTIONS, formatDistance } from '../utils/distance';
import { matchesCategory } from '../utils/filter';

interface HomePageProps {
  location: LocationState;
  restaurants: RestaurantWithDistance[];
  dataSource?: 'sample' | 'kakao';
  dataSourceFallbackReason?: string | null;
  keptIds: string[];
  defaultCategories: Category[];
  customCategories: Category[];
  radius: WalkRadius;
  selectedCategoryId: string;
  onChangeRadius: (radius: WalkRadius) => void;
  onChangeCategory: (categoryId: string) => void;
  onAddCustomCategory: (label: string, keywords: string[]) => void;
  onDeleteCustomCategory: (id: string) => void;
  onSelectRestaurant: (restaurant: RestaurantWithDistance) => void;
  onToggleKeep: (id: string) => void;
  onClearAllKeep: () => void;
  /** 상단 위치 버튼을 누르면 위치 설정(LocationModal)을 엽니다. */
  onOpenLocationModal: () => void;
  /** 초기 위치 확인·첫 주변 검색 중에는 의정부역 대신 로딩 화면을 보여 줍니다. */
  isLoadingRestaurants?: boolean;
  /** KEEP 보관함·카테고리 관리 시트 등 홈 오버레이가 열리면 true를 알려줍니다(탭 스와이프 잠금용). */
  onOverlayOpenChange?: (open: boolean) => void;
}

export function HomePage({
  location,
  restaurants,
  dataSource = 'sample',
  dataSourceFallbackReason = null,
  keptIds,
  defaultCategories,
  customCategories,
  radius,
  selectedCategoryId,
  onChangeRadius,
  onChangeCategory,
  onAddCustomCategory,
  onDeleteCustomCategory,
  onSelectRestaurant,
  onToggleKeep,
  onClearAllKeep,
  onOpenLocationModal,
  isLoadingRestaurants = false,
  onOverlayOpenChange,
}: HomePageProps) {
  const [isKeepSheetOpen, setIsKeepSheetOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  // 대량(165~279곳) 목록을 한 번에 마운트하지 않고 30곳씩 점진적으로 렌더링합니다.
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onOverlayOpenChange?.(isKeepSheetOpen || isCategoryModalOpen);
  }, [isKeepSheetOpen, isCategoryModalOpen, onOverlayOpenChange]);

  const categories = useMemo(
    () => [...defaultCategories, ...customCategories],
    [defaultCategories, customCategories],
  );

  const keptIdSet = useMemo(() => new Set(keptIds), [keptIds]);

  const restaurantsInRadius = useMemo(
    () => restaurants.filter((item) => item.distanceMeters <= radius),
    [restaurants, radius],
  );

  const activeCategory = useMemo(
    () => categories.find((cat) => cat.id === selectedCategoryId) ?? categories[0],
    [categories, selectedCategoryId],
  );

  // 카테고리 필터링·KEEP 스냅샷 병합 이후에도 목록은 항상 가까운 순(거리 오름차순)으로 보장합니다.
  const filteredRestaurants = useMemo(() => {
    const list = !activeCategory
      ? restaurantsInRadius
      : restaurantsInRadius.filter((item) => matchesCategory(item, activeCategory));
    return [...list].sort((a, b) => a.distanceMeters - b.distanceMeters);
  }, [restaurantsInRadius, activeCategory]);

  const locationLat = location.coords.lat;
  const locationLng = location.coords.lng;

  // 반경·카테고리·기준 위치가 바뀌면 표시 개수를 처음 30곳으로 깔끔히 되돌립니다.
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [radius, selectedCategoryId, locationLat, locationLng]);

  const visibleRestaurants = useMemo(
    () => filteredRestaurants.slice(0, visibleCount),
    [filteredRestaurants, visibleCount],
  );
  const hasMoreRestaurants = visibleCount < filteredRestaurants.length;
  const remainingCount = Math.max(0, filteredRestaurants.length - visibleCount);

  const loadMoreRestaurants = () => {
    setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredRestaurants.length));
  };

  // 하단 센티넬이 화면 근처에 들어오면 자동으로 +30곳을 추가합니다(안드로이드 웹뷰에서도 끝까지 도달 보장).
  useEffect(() => {
    if (!hasMoreRestaurants) return;
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredRestaurants.length));
      },
      { rootMargin: '240px 0px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreRestaurants, filteredRestaurants.length]);

  const keptRestaurants = useMemo(
    () => restaurants.filter((item) => keptIdSet.has(item.id)),
    [restaurants, keptIdSet],
  );

  const currentRadiusOption = RADIUS_OPTIONS.find((opt) => opt.value === radius);

  // 위치 확인 중(또는 첫 주변 검색 중)에는 의정부역 기준 맛집이 먼저 번쩍이지 않도록
  // 깔끔한 로딩 상태만 보여 줍니다.
  if (isLoadingRestaurants || location.status === 'idle') {
    const isLocating = location.status === 'idle';
    return (
      <div className="min-h-full pb-24">
        <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-slate-50/92 px-4 pt-4 pb-3 backdrop-blur-md safe-pt dark:border-zinc-800/80 dark:bg-zinc-950/92">
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
            뭐먹을래?
          </h1>
          <p className="mt-0.5 text-[10px] font-medium text-slate-500 dark:text-zinc-400">
            도보 67m/분 기준
          </p>
        </header>

        <div
          className="flex flex-col items-center px-4 pt-10 text-center"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="h-7 w-7 animate-spin text-orange-500" aria-hidden="true" />
          <p className="mt-3 text-sm font-bold text-slate-800 dark:text-zinc-100">
            {isLocating ? '현재 위치를 찾는 중...' : '주변 맛집을 불러오는 중...'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            지금 계신 곳 기준으로 가까운 식당을 찾고 있어요
          </p>
        </div>

        <div className="mt-6 space-y-3 px-4" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="flex animate-pulse gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="h-20 w-20 shrink-0 rounded-2xl bg-slate-200 dark:bg-zinc-800" />
              <div className="flex-1 space-y-2 py-1">
                <div className="h-3.5 w-2/3 rounded bg-slate-200 dark:bg-zinc-800" />
                <div className="h-3 w-1/2 rounded bg-slate-200/80 dark:bg-zinc-800/80" />
                <div className="h-3 w-1/3 rounded bg-slate-200/80 dark:bg-zinc-800/80" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full pb-24">
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-slate-50/92 px-4 pt-4 pb-3 backdrop-blur-md safe-pt dark:border-zinc-800/80 dark:bg-zinc-950/92">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
              뭐먹을래?
            </h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-medium text-slate-500 dark:text-zinc-400">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-bold ${
                  dataSource === 'kakao'
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'bg-slate-200/80 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    dataSource === 'kakao' ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                  aria-hidden="true"
                />
                {dataSource === 'kakao' ? '카카오 API 실시간' : '샘플 데이터'}
              </span>
              <span>도보 67m/분 기준</span>
              {dataSource === 'sample' && dataSourceFallbackReason && (
                <span className="text-amber-700 dark:text-amber-400">
                  · 카카오 API 대체: {dataSourceFallbackReason}
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsKeepSheetOpen(true)}
            className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 shadow-xs transition active:scale-95 hover:border-rose-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <Bookmark className="h-3.5 w-3.5 text-rose-500" fill={keptIds.length > 0 ? 'currentColor' : 'none'} />
            <span>KEEP 보관함</span>
            <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
              {keptIds.length}
            </span>
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenLocationModal}
            disabled={location.isLoading}
            aria-haspopup="dialog"
            className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-orange-100/90 px-3 py-1.5 text-xs font-semibold text-orange-800 transition active:scale-95 hover:bg-orange-200/80 disabled:opacity-60 dark:bg-orange-500/15 dark:text-orange-300 dark:hover:bg-orange-500/25"
          >
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {location.isLoading ? '위치 확인 중...' : location.label}
            </span>
            <RefreshCw className={`h-3 w-3 shrink-0 ${location.isLoading ? 'animate-spin' : ''}`} />
          </button>

          <span className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            반경 내 {restaurantsInRadius.length}곳
          </span>
        </div>

        {location.notice && (
          <p className="mt-2 text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            {location.notice}
          </p>
        )}

        {location.errorMessage && (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-1.5 text-[11px] text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
            {location.errorMessage}
          </p>
        )}
      </header>

      <section className="px-4 pt-3.5" aria-label="도보 반경 선택">
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-200/70 p-1 dark:bg-zinc-900">
          {RADIUS_OPTIONS.map((option) => {
            const isSelected = radius === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onChangeRadius(option.value)}
                aria-pressed={isSelected}
                className={`rounded-xl px-2 py-2 text-center transition ${
                  isSelected
                    ? 'bg-white text-orange-600 shadow-xs dark:bg-zinc-800 dark:text-orange-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <div className="text-xs font-bold">{option.label}</div>
                <div className="text-[10px] font-medium opacity-80">{option.distanceLabel}</div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-3.5 flex items-center gap-1.5 pl-4" aria-label="테마 카테고리 선택">
        <div className="no-scrollbar flex flex-1 gap-2 overflow-x-auto py-1 pr-1" data-no-tab-swipe>
          {categories.map((category) => {
            const isActive = selectedCategoryId === category.id;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => onChangeCategory(category.id)}
                aria-pressed={isActive}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-orange-500 dark:text-white'
                    : category.isCustom
                      ? 'border border-orange-300/90 bg-orange-50/70 text-orange-700 hover:bg-orange-100/70 dark:border-orange-500/40 dark:bg-orange-500/10 dark:text-orange-300'
                      : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
                }`}
              >
                {category.isCustom && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isActive ? 'bg-orange-300 dark:bg-white' : 'bg-orange-500 dark:bg-orange-400'
                    }`}
                    aria-hidden="true"
                  />
                )}
                {category.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setIsCategoryModalOpen(true)}
          aria-label="카테고리 추가 및 관리"
          className="mr-4 inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-xs transition active:scale-95 hover:border-orange-400 hover:text-orange-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-orange-400 dark:hover:text-orange-400"
        >
          <Plus className="h-3.5 w-3.5" />
          추가
        </button>
      </section>

      {activeCategory?.isCustom && (
        <div className="mx-4 mt-2.5 flex items-center justify-between gap-2 rounded-2xl bg-orange-50/80 px-3.5 py-2 text-[11px] text-orange-800 dark:bg-orange-500/10 dark:text-orange-300">
          <p className="truncate">
            내 키워드: <span className="font-semibold">{activeCategory.keywords.join(', ')}</span>
          </p>
          <button
            type="button"
            onClick={() => setIsCategoryModalOpen(true)}
            className="shrink-0 font-bold underline underline-offset-2"
          >
            관리
          </button>
        </div>
      )}

      <section className="mt-4 px-4" aria-label="추천 식당 목록">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800 dark:text-zinc-100">
            {activeCategory?.label ?? '전체'} 추천{' '}
            <span className="text-orange-600 dark:text-orange-400">
              {filteredRestaurants.length}곳
            </span>
          </h2>
          <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            {currentRadiusOption?.label} ({currentRadiusOption?.distanceLabel}) 이내 · 가까운 순
          </span>
        </div>

        {filteredRestaurants.length > 0 ? (
          <>
            <div className="space-y-3">
              {visibleRestaurants.map((restaurant) => (
                <RestaurantCard
                  key={restaurant.id}
                  restaurant={restaurant}
                  isKept={keptIdSet.has(restaurant.id)}
                  onSelect={onSelectRestaurant}
                  onToggleKeep={onToggleKeep}
                />
              ))}
            </div>

            <div className="mt-4 flex flex-col items-center gap-2 pb-1" data-testid="home-list-footer">
              <div ref={sentinelRef} aria-hidden="true" className="h-px w-full" data-testid="home-scroll-sentinel" />
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                표시 중:{' '}
                <span className="font-bold text-slate-700 dark:text-zinc-200">
                  {visibleRestaurants.length}
                </span>{' '}
                / {filteredRestaurants.length}곳
              </p>
              {hasMoreRestaurants ? (
                <button
                  type="button"
                  onClick={loadMoreRestaurants}
                  data-testid="home-load-more"
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-700 shadow-xs transition active:scale-[0.99] hover:border-orange-300 hover:text-orange-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-orange-500/60 dark:hover:text-orange-400"
                >
                  더 보기 (남은 {remainingCount}곳)
                </button>
              ) : (
                <p className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                  주변 {filteredRestaurants.length}곳을 모두 확인했어요!
                </p>
              )}
            </div>
          </>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center dark:border-zinc-700 dark:bg-zinc-900">
            <p className="text-3xl" aria-hidden="true">
              🍽️
            </p>
            <p className="mt-2 text-sm font-bold text-slate-800 dark:text-zinc-100">
              조건에 맞는 식당이 없어요
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              도보 반경을 넓히거나 테마를 전체로 바꿔 보세요.
            </p>
            <div className="mt-4 flex justify-center gap-2">
              {selectedCategoryId !== 'all' && (
                <button
                  type="button"
                  onClick={() => onChangeCategory('all')}
                  className="rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white dark:bg-zinc-100 dark:text-zinc-900"
                >
                  전체 테마 보기
                </button>
              )}
              {radius < 2000 && (
                <button
                  type="button"
                  onClick={() => onChangeRadius(2000)}
                  className="rounded-full bg-orange-500 px-4 py-2 text-xs font-bold text-white"
                >
                  30분(2.0km)으로 넓히기
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {isKeepSheetOpen && (
        <KeepStorageSheet
          restaurants={keptRestaurants}
          onClose={() => setIsKeepSheetOpen(false)}
          onSelect={(restaurant) => {
            setIsKeepSheetOpen(false);
            onSelectRestaurant(restaurant);
          }}
          onRemove={onToggleKeep}
          onClearAll={onClearAllKeep}
        />
      )}

      <CategoryModal
        isOpen={isCategoryModalOpen}
        defaultCategories={defaultCategories}
        customCategories={customCategories}
        onClose={() => setIsCategoryModalOpen(false)}
        onAddCategory={onAddCustomCategory}
        onDeleteCategory={onDeleteCustomCategory}
      />
    </div>
  );
}

interface KeepStorageSheetProps {
  restaurants: RestaurantWithDistance[];
  onClose: () => void;
  onSelect: (restaurant: RestaurantWithDistance) => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
}

function KeepStorageSheet({
  restaurants,
  onClose,
  onSelect,
  onRemove,
  onClearAll,
}: KeepStorageSheetProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <Portal>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[1px] animate-fade-in"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="keep-sheet-title"
      >
        <div
          className="flex max-h-[82dvh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl animate-sheet-up safe-pb dark:bg-zinc-900 dark:ring-1 dark:ring-zinc-800"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex justify-center pt-3 pb-1">
            <div className="h-1.5 w-10 rounded-full bg-slate-200 dark:bg-zinc-700" />
          </div>

          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-rose-500" fill="currentColor" />
              <h2 id="keep-sheet-title" className="text-base font-bold text-slate-900 dark:text-zinc-50">
                KEEP 보관함 ({restaurants.length}곳)
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {restaurants.length > 0 && !confirmClear && (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-zinc-800"
                >
                  전체 해제
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="KEEP 보관함 닫기"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {confirmClear && (
            <div className="flex items-center justify-between gap-2 bg-rose-50 px-5 py-2.5 text-xs text-rose-800 dark:bg-rose-500/15 dark:text-rose-300">
              <span>보관함의 모든 식당을 해제할까요?</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-lg bg-white px-2.5 py-1 font-semibold text-slate-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="rounded-lg bg-rose-500 px-2.5 py-1 font-semibold text-white"
                >
                  해제
                </button>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-5 py-4">
            {restaurants.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-3xl" aria-hidden="true">
                  💛
                </p>
                <p className="mt-2 text-sm font-bold text-slate-700 dark:text-zinc-200">
                  아직 저장한 식당이 없어요
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                  마음에 드는 식당 카드의 하트 버튼을 눌러 KEEP해 보세요.
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {restaurants.map((restaurant) => (
                  <li
                    key={restaurant.id}
                    className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-800/60"
                  >
                    <button
                      type="button"
                      onClick={() => onSelect(restaurant)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <FoodPhoto
                        restaurant={restaurant}
                        className="h-11 w-11 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-zinc-50">
                          {restaurant.name}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
                          {restaurant.signatureMenu?.trim() && <>{restaurant.signatureMenu} · </>}
                          도보 {restaurant.walkMinutes}분 ({formatDistance(restaurant.distanceMeters)})
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemove(restaurant.id)}
                      aria-label={`${restaurant.name} 보관함에서 제거`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </Portal>
  );
}
