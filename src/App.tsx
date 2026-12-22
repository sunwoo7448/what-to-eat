import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTabSwipe } from './hooks/useTabSwipe';
import { BottomNav } from './components/BottomNav';
import { DetailSheet } from './components/DetailSheet';
import { LocationModal } from './components/LocationModal';
import { DEFAULT_CATEGORIES } from './data/restaurants';
import { GamePage, type RouletteSource } from './pages/GamePage';
import { HomePage } from './pages/HomePage';
import { ReelsPage } from './pages/ReelsPage';
import type { Category, LocationState, Restaurant, TabId, WalkRadius } from './types';
import { UIJEONGBU_STATION_COORDS, enrichRestaurantsWithDistance } from './utils/distance';
import { fetchNearbyRestaurants } from './utils/api';
import {
  PAGER_TRANSITION_EASING,
  PAGER_TRANSITION_MS,
  TAB_ORDER,
  buildTrackTransform,
} from './utils/swipe';
import {
  createRestaurantSnapshot,
  loadCustomCategories,
  loadKeepIds,
  loadKeepSnapshots,
  loadLocationDecision,
  mergeKeptSnapshots,
  saveCustomCategories,
  saveKeepIds,
  saveKeepSnapshots,
  saveLocationDecision,
  type KeepSnapshots,
} from './utils/storage';

interface DataSourceInfo {
  source: 'sample' | 'kakao';
  fallbackReason: string | null;
}

const INITIAL_LOCATION: LocationState = {
  coords: UIJEONGBU_STATION_COORDS,
  status: 'fallback',
  label: '의정부역 기준',
  isLoading: false,
  errorMessage: null,
};

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [radius, setRadius] = useState<WalkRadius>(1400);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [rawRestaurants, setRawRestaurants] = useState<Restaurant[]>([]);
  const [dataSourceInfo, setDataSourceInfo] = useState<DataSourceInfo>({
    source: 'sample',
    fallbackReason: null,
  });
  const [keptIds, setKeptIds] = useState<string[]>(() => loadKeepIds());
  const [keepSnapshots, setKeepSnapshots] = useState<KeepSnapshots>(() => loadKeepSnapshots());
  const fetchSeqRef = useRef(0);
  const [customCategories, setCustomCategories] = useState<Category[]>(() =>
    loadCustomCategories(),
  );
  const [location, setLocation] = useState<LocationState>(INITIAL_LOCATION);
  const [showLocationModal, setShowLocationModal] = useState<boolean>(
    () => loadLocationDecision() === null,
  );
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null);
  const [gameDefaultSource, setGameDefaultSource] = useState<RouletteSource>('balance');
  const [isRouletteSpinning, setIsRouletteSpinning] = useState(false);
  const [homeOverlayOpen, setHomeOverlayOpen] = useState(false);

  const handleChangeTab = useCallback((tab: TabId) => {
    if (tab === 'game') {
      setGameDefaultSource('balance');
    }
    setActiveTab(tab);
  }, []);

  // 상세 시트·위치 모달·홈 보관함/카테고리 시트가 열려 있거나 룰렛이 회전 중이면 탭 스와이프를 무시합니다.
  const isModalOpen = selectedRestaurantId !== null || showLocationModal || homeOverlayOpen;
  const tabSwipe = useTabSwipe({
    activeTab,
    onChangeTab: handleChangeTab,
    modalOpen: isModalOpen,
    rouletteSpinning: isRouletteSpinning,
  });
  const activeIndex = Math.max(0, TAB_ORDER.indexOf(activeTab));
  const pagerPanelClass =
    'h-full w-1/3 shrink-0 overflow-x-hidden overflow-y-auto overscroll-x-contain';

  const requestCurrentLocation = useCallback((persistDecision: boolean) => {
    if (persistDecision) {
      saveLocationDecision('agreed');
    }

    if (!('geolocation' in navigator)) {
      setLocation({
        coords: UIJEONGBU_STATION_COORDS,
        status: 'fallback',
        label: '의정부역 기준',
        isLoading: false,
        errorMessage: '이 기기에서는 위치 확인을 지원하지 않아 의정부역 기준으로 안내합니다.',
      });
      setShowLocationModal(false);
      return;
    }

    setLocation((prev) => ({ ...prev, isLoading: true, errorMessage: null }));

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          coords: {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          },
          status: 'granted',
          label: '현재 위치 기준',
          isLoading: false,
          errorMessage: null,
        });
        setShowLocationModal(false);
      },
      () => {
        setLocation({
          coords: UIJEONGBU_STATION_COORDS,
          status: 'fallback',
          label: '의정부역 기준',
          isLoading: false,
          errorMessage: '위치를 가져오지 못해 의정부역 기준으로 안내합니다.',
        });
        setShowLocationModal(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 60000,
      },
    );
  }, []);

  const useDefaultLocation = useCallback(() => {
    saveLocationDecision('declined');
    setLocation({
      coords: UIJEONGBU_STATION_COORDS,
      status: 'fallback',
      label: '의정부역 기준',
      isLoading: false,
      errorMessage: null,
    });
    setShowLocationModal(false);
  }, []);

  useEffect(() => {
    let isMounted = true;
    const requestId = fetchSeqRef.current + 1;
    fetchSeqRef.current = requestId;
    fetchNearbyRestaurants({ origin: location.coords, radius }).then((result) => {
      if (isMounted && fetchSeqRef.current === requestId) {
        setRawRestaurants(result.restaurants);
        setDataSourceInfo({
          source: result.source,
          fallbackReason: result.fallbackReason ?? null,
        });
      }
    });
    return () => {
      isMounted = false;
    };
  }, [location.coords, radius]);

  useEffect(() => {
    saveKeepIds(keptIds);
  }, [keptIds]);

  useEffect(() => {
    saveKeepSnapshots(keepSnapshots);
  }, [keepSnapshots]);

  useEffect(() => {
    saveCustomCategories(customCategories);
  }, [customCategories]);

  const restaurantsWithDistance = useMemo(() => {
    // 현재 API/샘플 목록에 없는 KEEP 식당은 저장된 스냅샷으로 복원해
    // KEEP 보관함·상세 시트·내 KEEP 룰렛에서 정보가 사라지지 않게 합니다.
    const merged = mergeKeptSnapshots(rawRestaurants, keptIds, keepSnapshots);
    return enrichRestaurantsWithDistance(merged, location.coords);
  }, [rawRestaurants, keptIds, keepSnapshots, location.coords]);

  const selectedRestaurant = useMemo(
    () => restaurantsWithDistance.find((item) => item.id === selectedRestaurantId) ?? null,
    [restaurantsWithDistance, selectedRestaurantId],
  );

  const toggleKeep = useCallback(
    (id: string) => {
      const isKept = keptIds.includes(id);
      if (isKept) {
        setKeptIds((prev) => prev.filter((item) => item !== id));
        setKeepSnapshots((prev) => {
          if (!(id in prev)) return prev;
          const next = { ...prev };
          delete next[id];
          return next;
        });
        return;
      }

      const target = restaurantsWithDistance.find((item) => item.id === id);
      setKeptIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      if (target) {
        const snapshot = createRestaurantSnapshot(target);
        setKeepSnapshots((prev) => ({ ...prev, [id]: snapshot }));
      }
    },
    [keptIds, restaurantsWithDistance],
  );

  const addKeep = useCallback(
    (id: string) => {
      if (keptIds.includes(id)) return;
      const target = restaurantsWithDistance.find((item) => item.id === id);
      setKeptIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      if (target) {
        const snapshot = createRestaurantSnapshot(target);
        setKeepSnapshots((prev) => ({ ...prev, [id]: snapshot }));
      }
    },
    [keptIds, restaurantsWithDistance],
  );

  const clearAllKeep = useCallback(() => {
    setKeptIds([]);
    setKeepSnapshots({});
  }, []);

  const handleAddCustomCategory = useCallback((label: string, keywords: string[]) => {
    const newCategory: Category = {
      id: `custom_${Date.now()}`,
      label,
      keywords,
      isCustom: true,
    };
    setCustomCategories((prev) => [...prev, newCategory]);
    setSelectedCategoryId(newCategory.id);
  }, []);

  const handleDeleteCustomCategory = useCallback((id: string) => {
    setCustomCategories((prev) => prev.filter((category) => category.id !== id));
    setSelectedCategoryId((prevSelected) => (prevSelected === id ? 'all' : prevSelected));
  }, []);

  return (
    <div className="min-h-dvh bg-slate-100 dark:bg-black">
      <div className="relative mx-auto h-dvh w-full max-w-md overflow-hidden bg-slate-50 shadow-xl dark:bg-zinc-950 dark:shadow-none">
        {/* 페이저 뷰포트: 3개 탭 패널을 상시 마운트한 300% 슬라이드 트랙 */}
        <div
          ref={tabSwipe.viewportRef}
          className="h-dvh w-full overflow-hidden"
          data-testid="tab-pager-viewport"
          aria-label="탭 콘텐츠 페이저"
        >
          <div
            ref={tabSwipe.trackRef}
            className="flex h-full w-[300%] will-change-transform"
            data-testid="tab-pager-track"
            data-active-tab={activeTab}
            style={
              tabSwipe.isDragging
                ? { transition: 'none' }
                : {
                    transform: buildTrackTransform(activeIndex, TAB_ORDER.length),
                    transition: `transform ${PAGER_TRANSITION_MS}ms ${PAGER_TRANSITION_EASING}`,
                  }
            }
          >
            <section
              data-tab-panel="home"
              aria-hidden={activeTab !== 'home'}
              className={pagerPanelClass}
            >
              <HomePage
                location={location}
                restaurants={restaurantsWithDistance}
                dataSource={dataSourceInfo.source}
                dataSourceFallbackReason={dataSourceInfo.fallbackReason}
                keptIds={keptIds}
                defaultCategories={DEFAULT_CATEGORIES}
                customCategories={customCategories}
                radius={radius}
                selectedCategoryId={selectedCategoryId}
                onChangeRadius={setRadius}
                onChangeCategory={setSelectedCategoryId}
                onAddCustomCategory={handleAddCustomCategory}
                onDeleteCustomCategory={handleDeleteCustomCategory}
                onSelectRestaurant={(restaurant) => setSelectedRestaurantId(restaurant.id)}
                onToggleKeep={toggleKeep}
                onClearAllKeep={clearAllKeep}
                onRequestLocation={() => requestCurrentLocation(true)}
                onOverlayOpenChange={setHomeOverlayOpen}
              />
            </section>

            <section
              data-tab-panel="reels"
              aria-hidden={activeTab !== 'reels'}
              className={pagerPanelClass}
            >
              <ReelsPage
                restaurants={restaurantsWithDistance}
                keptIds={keptIds}
                radius={radius}
                onChangeRadius={setRadius}
                onKeepAdd={addKeep}
                onToggleKeep={toggleKeep}
                onSelectRestaurant={(restaurant) => setSelectedRestaurantId(restaurant.id)}
                onOpenRoulette={() => {
                  setGameDefaultSource('all');
                  setActiveTab('game');
                }}
              />
            </section>

            <section
              data-tab-panel="game"
              aria-hidden={activeTab !== 'game'}
              className={pagerPanelClass}
            >
              <GamePage
                restaurants={restaurantsWithDistance}
                keptIds={keptIds}
                radius={radius}
                defaultSource={gameDefaultSource}
                onChangeRadius={setRadius}
                onSelectRestaurant={(restaurant) => setSelectedRestaurantId(restaurant.id)}
                onToggleKeep={toggleKeep}
                onRouletteSpinningChange={setIsRouletteSpinning}
              />
            </section>
          </div>
        </div>

        {/* 하단 탭바는 페이저 바깥에 고정해 탭 이동 중에도 흔들리지 않게 유지합니다. */}
        <BottomNav activeTab={activeTab} onChangeTab={handleChangeTab} />

        {/* 상세 시트·위치 모달도 페이저 바깥 루트에 두어 fixed 기준이 transform에 갇히지 않게 합니다. */}
        <DetailSheet
          restaurant={selectedRestaurant}
          isKept={selectedRestaurant ? keptIds.includes(selectedRestaurant.id) : false}
          onClose={() => setSelectedRestaurantId(null)}
          onToggleKeep={toggleKeep}
        />

        <LocationModal
          isOpen={showLocationModal}
          isLoading={location.isLoading}
          onAgree={() => requestCurrentLocation(true)}
          onUseDefault={useDefaultLocation}
        />
      </div>
    </div>
  );
}

export default App;
