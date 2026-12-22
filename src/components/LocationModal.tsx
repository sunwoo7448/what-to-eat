import { MapPin, Navigation, X } from 'lucide-react';

interface LocationModalProps {
  isOpen: boolean;
  isLoading: boolean;
  /** 지금 기준으로 쓰고 있는 위치 표시 (예: 노원구 공릉동) */
  currentLabel?: string | null;
  onUseCurrentLocation: () => void;
  onUseDefaultStation: () => void;
  onClose: () => void;
}

export function LocationModal({
  isOpen,
  isLoading,
  currentLabel = null,
  onUseCurrentLocation,
  onUseDefaultStation,
  onClose,
}: LocationModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-5 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-modal-title"
      onClick={() => {
        if (!isLoading) onClose();
      }}
    >
      <div
        className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl dark:bg-zinc-900 dark:ring-1 dark:ring-zinc-800"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
            <MapPin className="h-6 w-6" />
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            aria-label="위치 설정 닫기"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition active:scale-95 hover:bg-slate-200 disabled:opacity-60 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2
          id="location-modal-title"
          className="text-xl font-bold tracking-tight text-slate-900 dark:text-zinc-50"
        >
          위치 설정
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
          현재 위치(GPS)를 다시 찾거나 의정부역 기준으로 둘러볼 수 있어요.
        </p>

        <div className="mt-4 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 dark:bg-zinc-800/80 dark:text-zinc-400">
          {currentLabel && (
            <p className="text-slate-700 dark:text-zinc-300">
              지금 기준:{' '}
              <span className="font-semibold text-slate-800 dark:text-zinc-200">
                {currentLabel}
              </span>
            </p>
          )}
          <p>
            위치 확인에 실패하면 최근에 확인한 위치, 그게 없으면 기본 기준점인{' '}
            <span className="font-semibold text-slate-800 dark:text-zinc-200">의정부역</span>으로
            보여 드려요.
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onUseCurrentLocation}
            disabled={isLoading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-60 hover:bg-orange-600 dark:bg-orange-500 dark:hover:bg-orange-400"
          >
            <Navigation className="h-4 w-4" />
            {isLoading ? '위치 확인 중...' : '현재 위치로 재설정'}
          </button>
          <button
            type="button"
            onClick={onUseDefaultStation}
            disabled={isLoading}
            className="w-full rounded-2xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700 transition active:scale-[0.99] hover:bg-slate-200 disabled:opacity-60 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            의정부역 기준으로 둘러보기
          </button>
        </div>
      </div>
    </div>
  );
}
