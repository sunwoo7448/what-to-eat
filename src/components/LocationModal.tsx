import { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Navigation, Search, X } from 'lucide-react';
import { Portal } from './Portal';
import type { PlaceSearchResult, RecentLocation } from '../types';
import { searchLocationWithStatus } from '../utils/api';

interface LocationModalProps {
  isOpen: boolean;
  isLoading: boolean;
  /** 지금 기준으로 쓰고 있는 위치 표시 (예: 창동역, 노원구 공릉동) */
  currentLabel?: string | null;
  /** GPS 실패 등으로 위치를 못 찾았을 때의 안내 문구 */
  errorMessage?: string | null;
  /** 최근 검색한 위치(최신순, 최대 5개) */
  recentLocations: RecentLocation[];
  onUseCurrentLocation: () => void;
  onSelectPlace: (place: PlaceSearchResult) => void;
  onRemoveRecentLocation: (id: string) => void;
  onClearRecentLocations: () => void;
  onClose: () => void;
}

/**
 * 위치 설정 모달.
 * - 현재 기준 위치 카드 + `현재 위치로 재설정`(GPS)
 * - 역·동네·주소 검색(카카오 로컬 키워드 검색 + 0건 시 주소 보조 검색)
 * - 검색 결과를 탭하면 그 좌표를 앱 기준 위치로 전환하고 모달을 닫습니다.
 * - 검색어가 비어 있으면 최근 검색한 위치 칩을 보여 줍니다.
 */
export function LocationModal({
  isOpen,
  isLoading,
  currentLabel = null,
  errorMessage = null,
  recentLocations,
  onUseCurrentLocation,
  onSelectPlace,
  onRemoveRecentLocation,
  onClearRecentLocations,
  onClose,
}: LocationModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const searchSeqRef = useRef(0);

  // 모달이 닫히면 검색 상태를 초기화하고 진행 중이던 검색 응답을 무시합니다.
  useEffect(() => {
    if (!isOpen) {
      searchSeqRef.current += 1;
      setQuery('');
      setResults([]);
      setIsSearching(false);
      setSearchError(null);
      setHasSearched(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const runSearch = async (raw: string) => {
    const q = raw.trim();
    if (!q) {
      searchSeqRef.current += 1;
      setResults([]);
      setSearchError(null);
      setHasSearched(false);
      setIsSearching(false);
      return;
    }

    const seq = searchSeqRef.current + 1;
    searchSeqRef.current = seq;
    setIsSearching(true);
    setSearchError(null);
    setHasSearched(true);

    const outcome = await searchLocationWithStatus(q);
    if (searchSeqRef.current !== seq) return;
    setResults(outcome.results);
    setSearchError(outcome.errorReason);
    setIsSearching(false);
  };

  const clearQuery = () => {
    searchSeqRef.current += 1;
    setQuery('');
    setResults([]);
    setSearchError(null);
    setHasSearched(false);
    setIsSearching(false);
  };

  const trimmedQuery = query.trim();

  return (
    <Portal>
      <div
        className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/45 p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-modal-title"
        onClick={() => {
          if (!isLoading) onClose();
        }}
      >
        <div
          className="max-h-[85dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-line bg-card p-5"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="mb-4 flex items-start justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <MapPin className="h-5 w-5" />
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              aria-label="위치 설정 닫기"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-ink-sub transition active:scale-95 disabled:opacity-60"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <h2 id="location-modal-title" className="text-lg font-bold tracking-tight text-ink">
            위치 설정
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-sub">
            현재 위치(GPS)를 다시 찾거나, 역·동네·주소를 검색해 주변 맛집을 찾아보세요.
          </p>

          {/* 현재 기준 위치 카드 */}
          <div className="mt-4 rounded-xl bg-surface px-3.5 py-2.5 text-xs leading-relaxed text-ink-sub">
            {currentLabel && (
              <p className="flex items-center gap-1.5 text-ink-sub">
                <span className="shrink-0">지금 기준:</span>
                <span className="truncate font-semibold text-ink">{currentLabel}</span>
              </p>
            )}
            <p className={currentLabel ? 'mt-1' : undefined}>
              {errorMessage
                ? '현재 위치를 가져오지 못했어요. 아래 검색창에서 역이나 동네를 검색해 보세요.'
                : '검색 결과를 고르면 그 주변 맛집으로 바뀌어요.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onUseCurrentLocation}
            disabled={isLoading}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white transition active:scale-[0.99] hover:bg-accent-hover disabled:opacity-60"
          >
            <Navigation className="h-4 w-4" />
            {isLoading ? '위치 확인 중...' : '현재 위치로 재설정'}
          </button>

          {/* 검색 입력창 */}
          <form
            className="mt-4 flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void runSearch(query);
            }}
            role="search"
          >
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="역, 동네, 주소 검색 (예: 창동역)"
                aria-label="역, 동네, 주소 검색"
                enterKeyHint="search"
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-xl border border-line bg-surface py-3 pr-9 pl-9 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:bg-bg focus:outline-none"
              />
              {query.length > 0 && (
                <button
                  type="button"
                  onClick={clearQuery}
                  aria-label="검색어 지우기"
                  className="absolute top-1/2 right-2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-line text-ink-sub transition active:scale-95"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={isSearching || trimmedQuery.length === 0}
              className="shrink-0 rounded-xl bg-accent px-4 py-3 text-sm font-bold text-white transition active:scale-[0.99] hover:bg-accent-hover disabled:opacity-50"
            >
              검색
            </button>
          </form>

          {/* 검색 중 표시 */}
          {isSearching && (
            <div
              className="mt-3 flex items-center justify-center gap-2 py-2 text-xs text-ink-sub"
              role="status"
              aria-live="polite"
            >
              <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
              <span>위치를 검색하는 중...</span>
            </div>
          )}

          {/* 검색 오류 */}
          {!isSearching && searchError && (
            <p
              className="mt-3 rounded-lg bg-warn-soft px-3 py-2 text-xs text-warn-ink"
              role="alert"
            >
              검색에 실패했어요 ({searchError})
            </p>
          )}

          {/* 검색 결과 */}
          {!isSearching && !searchError && hasSearched && results.length > 0 && (
            <div className="mt-3">
              <p className="px-1 pb-1.5 text-[11px] font-semibold text-ink-muted">
                검색 결과 {results.length}곳
              </p>
              <ul className="space-y-1.5">
                {results.map((place) => (
                  <li key={place.id}>
                    <button
                      type="button"
                      onClick={() => onSelectPlace(place)}
                      className="flex w-full items-start gap-2 rounded-xl border border-line bg-bg px-3.5 py-2.5 text-left transition active:scale-[0.99] hover:bg-surface"
                    >
                      <MapPin
                        className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-ink">
                          {place.name}
                        </span>
                        {place.address && (
                          <span className="mt-0.5 block truncate text-[11px] text-ink-sub">
                            {place.address}
                          </span>
                        )}
                        {place.category && (
                          <span className="mt-0.5 inline-block rounded-full bg-surface px-1.5 py-0.5 text-[10px] font-medium text-ink-sub">
                            {place.category}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* 검색 결과 0건 */}
          {!isSearching && !searchError && hasSearched && results.length === 0 && (
            <p className="mt-3 rounded-lg bg-surface px-3 py-2.5 text-xs text-ink-sub">
              검색 결과가 없어요. 다른 역 이름이나 동네 이름으로 검색해 보세요.
            </p>
          )}

          {/* 검색어가 비어 있을 때: 최근 검색한 위치 */}
          {trimmedQuery.length === 0 && recentLocations.length > 0 && (
            <div className="mt-4">
              <div className="flex items-center justify-between px-1 pb-1.5">
                <p className="text-[11px] font-semibold text-ink-muted">최근 검색한 위치</p>
                <button
                  type="button"
                  onClick={onClearRecentLocations}
                  className="text-[11px] font-semibold text-ink-muted transition hover:text-ink-sub"
                >
                  전체 지우기
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentLocations.map((item) => (
                  <span
                    key={item.id}
                    className="inline-flex items-center overflow-hidden rounded-full border border-line bg-surface"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectPlace(item)}
                      className="flex max-w-[11rem] items-center gap-1 py-1.5 pr-2 pl-3 text-xs font-semibold text-ink-sub transition hover:text-accent"
                    >
                      <MapPin className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
                      <span className="truncate">{item.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveRecentLocation(item.id)}
                      aria-label={`${item.name} 최근 검색에서 삭제`}
                      className="flex h-7 w-7 items-center justify-center text-ink-muted transition hover:text-ink-sub"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Portal>
  );
}
