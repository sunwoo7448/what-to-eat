import { useCallback, useEffect, useMemo, useState } from 'react';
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
  loadCustomCategories,
  loadKeepIds,
  loadLocationDecision,
  saveCustomCategories,
  saveKeepIds,
  saveLocationDecision,
} from './utils/storage';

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
  const [keptIds, setKeptIds] = useState<string[]>(() => loadKeepIds());
  const [customCategories, setCustomCategories] = useState<Category[]>(() =>
    loadCustomCategories(),
  );
  const [location, setLocation] = useState<LocationState>(INITIAL_LOCATION);
  const [showLocationModal, setShowLocationModal] = useState<boolean>(
    () => loadLocationDecision() === null,
  );
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null);
  const [gameDefaultSource, setGameDefaultSource] = useState<RouletteSource>('balance');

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
    fetchNearbyRestaurants({ origin: location.coords, radius }).then((result) => {
      if (isMounted) {
        setRawRestaurants(result.restaurants);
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
    saveCustomCategories(customCategories);
  }, [customCategories]);

  const restaurantsWithDistance = useMemo(
    () => enrichRestaurantsWithDistance(rawRestaurants, location.coords),
    [rawRestaurants, location.coords],
  );

  const selectedRestaurant = useMemo(
    () => restaurantsWithDistance.find((item) => item.id === selectedRestaurantId) ?? null,
    [restaurantsWithDistance, selectedRestaurantId],
  );

  const toggleKeep = useCallback((id: string) => {
    setKeptIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }, []);

  const addKeep = useCallback((id: string) => {
    setKeptIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const clearAllKeep = useCallback(() => {
    setKeptIds([]);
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
      <div className="relative mx-auto min-h-dvh w-full max-w-md bg-slate-50 shadow-xl dark:bg-zinc-950 dark:shadow-none">
        {activeTab === 'home' && (
          <HomePage
            location={location}
            restaurants={restaurantsWithDistance}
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
          />
        )}

        {activeTab === 'reels' && (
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
        )}

        {activeTab === 'game' && (
          <GamePage
            restaurants={restaurantsWithDistance}
            keptIds={keptIds}
            radius={radius}
            defaultSource={gameDefaultSource}
            onChangeRadius={setRadius}
            onSelectRestaurant={(restaurant) => setSelectedRestaurantId(restaurant.id)}
            onToggleKeep={toggleKeep}
          />
        )}

        <BottomNav
          activeTab={activeTab}
          onChangeTab={(tab) => {
            if (tab === 'game') {
              setGameDefaultSource('balance');
            }
            setActiveTab(tab);
          }}
        />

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
