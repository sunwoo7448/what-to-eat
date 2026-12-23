import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTabSwipe } from './hooks/useTabSwipe';
import { BottomNav } from './components/BottomNav';
import { DetailSheet } from './components/DetailSheet';
import { SplashScreen } from './components/SplashScreen';
import { LocationModal } from './components/LocationModal';
import { DEFAULT_CATEGORIES } from './data/restaurants';
import { GamePage, type RouletteSource } from './pages/GamePage';
import { HomePage } from './pages/HomePage';
import { ReelsPage } from './pages/ReelsPage';
import type {
  Category,
  LocationState,
  PlaceSearchResult,
  RecentLocation,
  Restaurant,
  TabId,
  WalkRadius,
} from './types';
import { enrichRestaurantsWithDistance } from './utils/distance';
import { fetchNearbyRestaurants, fetchRegionName } from './utils/api';
import {
  GEOLOCATION_OPTIONS,
  INITIAL_LOCATING_LOCATION,
  applyRegionNameToState,
  createLastKnownLocation,
  isValidCoordinates,
  normalizeRegionLabel,
  resolveGpsFailure,
  resolveGpsSuccess,
  resolveSearchedLocation,
} from './utils/location';
import {
  PAGER_TRANSITION_EASING,
  PAGER_TRANSITION_MS,
  TAB_ORDER,
  buildTrackTransform,
} from './utils/swipe';
import {
  addRecentLocation,
  createRestaurantSnapshot,
  loadCustomCategories,
  loadKeepIds,
  loadKeepSnapshots,
  loadLastKnownLocation,
  loadRecentLocations,
  mergeKeptSnapshots,
  removeRecentLocation,
  saveCustomCategories,
  saveKeepIds,
  saveKeepSnapshots,
  saveLastKnownLocation,
  saveRecentLocations,
  type KeepSnapshots,
} from './utils/storage';

interface DataSourceInfo {
  source: 'sample' | 'kakao';
  fallbackReason: string | null;
}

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
  const regionLookupSeqRef = useRef(0);
  const autoLocateStartedRef = useRef(false);
  const [hasLoadedRestaurants, setHasLoadedRestaurants] = useState(false);
  const [customCategories, setCustomCategories] = useState<Category[]>(() =>
    loadCustomCategories(),
  );
  const [location, setLocation] = useState<LocationState>(INITIAL_LOCATING_LOCATION);
  const [recentLocations, setRecentLocations] = useState<RecentLocation[]>(() =>
    loadRecentLocations(),
  );
  const locationRef = useRef(location);
  useEffect(() => {
    locationRef.current = location;
  }, [location]);
  const [showLocationModal, setShowLocationModal] = useState<boolean>(false);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null);
  const [gameDefaultSource, setGameDefaultSource] = useState<RouletteSource>('balance');
  const [isRouletteSpinning, setIsRouletteSpinning] = useState(false);
  const [homeOverlayOpen, setHomeOverlayOpen] = useState(false);
  // 앱 최초 마운트 1회만 보여 주는 오프닝 스플래시(탭 전환·위치 검색으로는 다시 뜨지 않음).
  const [isSplashDone, setIsSplashDone] = useState(false);
  const handleSplashFinished = useCallback(() => setIsSplashDone(true), []);
  // GPS 확인과 첫 주변(식당) 로드가 모두 끝나면 스플래시가 최소 노출 뒤 퇴장합니다.
  const isInitialLoadReady = location.status !== 'idle' && hasLoadedRestaurants;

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
  // GPU will-change:transform은 드래그 중이거나 탭 전환 애니메이션(약 280ms) 중에만 켭니다.
  // 평상시(세로 스크롤 중 포함)에는 'auto'로 해제해 웹뷰 합성 레이어 부담을 줄입니다.
  const isPagerAnimating = tabSwipe.isDragging || tabSwipe.isTransitioning;
  const pagerPanelClass =
    'h-full w-1/3 shrink-0 overflow-x-hidden overflow-y-auto overscroll-x-contain overscroll-y-contain';

  /** GPS 실패/권한 거부/타임아웃: 최근 위치 → 없으면 의정부역 순으로 대체합니다. */
  const applyGpsFailure = useCallback(() => {
    // 진행 중이던 행정구역 조회 결과가 뒤늦게 덮어쓰지 않도록 무효화합니다.
    regionLookupSeqRef.current += 1;
    setLocation((prev) => ({
      ...prev,
      ...resolveGpsFailure(loadLastKnownLocation()),
      isLoading: false,
    }));
  }, []);

  /**
   * 현재 위치(GPS)를 측정합니다. 앱 마운트 시 자동 1회 실행되고,
   * LocationModal의 '현재 위치로 재설정' 버튼으로 언제든 다시 실행할 수 있습니다.
   */
  const requestCurrentLocation = useCallback(() => {
    if (!('geolocation' in navigator)) {
      applyGpsFailure();
      setShowLocationModal(false);
      return;
    }

    setLocation((prev) => ({ ...prev, isLoading: true, errorMessage: null, notice: null }));

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };

        if (!isValidCoordinates(coords.lat, coords.lng)) {
          applyGpsFailure();
          setShowLocationModal(false);
          return;
        }

        // 성공 즉시 실제 좌표를 기준 위치로 설정하고 주변 검색(FD6)을 시작합니다.
        const resolved = resolveGpsSuccess(coords);
        setLocation((prev) => ({ ...prev, ...resolved, isLoading: false }));
        setShowLocationModal(false);
        saveLastKnownLocation(createLastKnownLocation(coords, resolved.label));

        // 행정구역(동) 이름은 응답이 오면 라벨만 조용히 바꿔 끼웁니다.
        const lookupId = regionLookupSeqRef.current + 1;
        regionLookupSeqRef.current = lookupId;
        void fetchRegionName(coords).then((regionName) => {
          if (regionLookupSeqRef.current !== lookupId) return;
          setLocation((prev) => applyRegionNameToState(prev, coords, regionName));
          const label = normalizeRegionLabel(regionName);
          if (label) {
            saveLastKnownLocation(createLastKnownLocation(coords, label));
          }
        });
      },
      () => {
        applyGpsFailure();
        setShowLocationModal(false);
      },
      GEOLOCATION_OPTIONS,
    );
  }, [applyGpsFailure]);

  /**
   * LocationModal에서 검색 결과(역·동네·주소)를 고른 경우:
   * - 그 좌표를 앱 기준 위치로 전환(source: 'manual', 라벨: 선택한 장소명, 세션 중 유지)
   * - 최근 검색 위치(`what_to_eat_recent_locations_v1`)에 저장하고 모달을 닫습니다.
   * - 홈·릴스·밸런스·룰렛이 모두 새 위치 기준으로 다시 계산됩니다.
   */
  const handleSelectPlace = useCallback((place: PlaceSearchResult) => {
    regionLookupSeqRef.current += 1;
    const currentCoords = locationRef.current.coords;
    const isSameCoords =
      Math.abs(currentCoords.lat - place.coords.lat) < 1e-6 &&
      Math.abs(currentCoords.lng - place.coords.lng) < 1e-6;
    if (!isSameCoords) {
      // 새 위치 기준으로 주변 맛집을 다시 불러오는 동안 로딩 상태를 보여 줍니다.
      setHasLoadedRestaurants(false);
    }
    setLocation((prev) => ({
      ...prev,
      ...resolveSearchedLocation(place),
      isLoading: false,
    }));
    setRecentLocations((prev) => {
      const next = addRecentLocation(prev, place);
      saveRecentLocations(next);
      return next;
    });
    setShowLocationModal(false);
  }, []);

  const handleRemoveRecentLocation = useCallback((id: string) => {
    setRecentLocations((prev) => {
      const next = removeRecentLocation(prev, id);
      saveRecentLocations(next);
      return next;
    });
  }, []);

  const handleClearRecentLocations = useCallback(() => {
    setRecentLocations([]);
    saveRecentLocations([]);
  }, []);

  // 앱 최초 마운트 시 의정부역으로 먼저 불러오지 않고, 무조건 현재 위치(GPS)부터 측정합니다.
  useEffect(() => {
    if (autoLocateStartedRef.current) return;
    autoLocateStartedRef.current = true;
    requestCurrentLocation();
  }, [requestCurrentLocation]);

  useEffect(() => {
    // 위치 확인 중(초기 상태)에는 기본 좌표(의정부역)로 음식점을 불러오지 않습니다.
    if (location.status === 'idle') return;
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
        setHasLoadedRestaurants(true);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [location.coords, location.status, radius]);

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
            className="flex h-full w-[300%]"
            data-testid="tab-pager-track"
            data-active-tab={activeTab}
            style={
              tabSwipe.isDragging
                ? { transition: 'none', willChange: isPagerAnimating ? 'transform' : 'auto' }
                : {
                    transform: buildTrackTransform(activeIndex, TAB_ORDER.length),
                    transition: `transform ${PAGER_TRANSITION_MS}ms ${PAGER_TRANSITION_EASING}`,
                    willChange: isPagerAnimating ? 'transform' : 'auto',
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
                onOpenLocationModal={() => setShowLocationModal(true)}
                isLoadingRestaurants={location.status === 'idle' || !hasLoadedRestaurants}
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
          currentLabel={location.status === 'idle' ? null : location.label}
          errorMessage={location.errorMessage}
          recentLocations={recentLocations}
          onUseCurrentLocation={requestCurrentLocation}
          onSelectPlace={handleSelectPlace}
          onRemoveRecentLocation={handleRemoveRecentLocation}
          onClearRecentLocations={handleClearRecentLocations}
          onClose={() => setShowLocationModal(false)}
        />
      </div>

      {/* 오프닝 스플래시: 최초 마운트에서만 렌더되고, 320ms 퇴장 전환 뒤 DOM에서 완전히 언마운트됩니다. */}
      {!isSplashDone && (
        <SplashScreen ready={isInitialLoadReady} onFinished={handleSplashFinished} />
      )}
    </div>
  );
}

export default App;
