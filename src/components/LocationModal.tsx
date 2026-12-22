import { MapPin, Navigation } from 'lucide-react';

interface LocationModalProps {
  isOpen: boolean;
  isLoading: boolean;
  onAgree: () => void;
  onUseDefault: () => void;
}

export function LocationModal({ isOpen, isLoading, onAgree, onUseDefault }: LocationModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-5 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-modal-title"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl dark:bg-zinc-900 dark:ring-1 dark:ring-zinc-800">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
          <MapPin className="h-6 w-6" />
        </div>

        <h2
          id="location-modal-title"
          className="text-xl font-bold tracking-tight text-slate-900 dark:text-zinc-50"
        >
          현재 위치를 사용해볼까요?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
          위치 정보를 허용하면 지금 계신 곳에서 식당까지의 거리와 도보 시간(67m/분 기준)을 바로
          계산해 드립니다.
        </p>

        <div className="mt-4 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 dark:bg-zinc-800/80 dark:text-zinc-400">
          허용하지 않거나 수신에 실패해도 기본 기준점인{' '}
          <span className="font-semibold text-slate-800 dark:text-zinc-200">의정부역</span>으로
          끊김 없이 이용할 수 있어요.
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onAgree}
            disabled={isLoading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-60 hover:bg-orange-600 dark:bg-orange-500 dark:hover:bg-orange-400"
          >
            <Navigation className="h-4 w-4" />
            {isLoading ? '위치 확인 중...' : '동의하고 내 위치로 찾기'}
          </button>
          <button
            type="button"
            onClick={onUseDefault}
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
