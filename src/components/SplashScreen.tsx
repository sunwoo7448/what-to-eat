import { useEffect, useRef, useState } from 'react';

/** 최소 노출 시간: 배민 스타일 오프닝 애니메이션을 충분히 보여 줍니다. */
export const SPLASH_MIN_MS = 1350;
/** 최대 노출 시간: GPS·식당 초기 로드가 늦어져도 이 시간에 퇴장을 시작합니다. */
export const SPLASH_MAX_MS = 2400;
/** 퇴장 페이드아웃 320ms: 끝나면 DOM에서 완전히 언마운트합니다. */
export const SPLASH_EXIT_MS = 320;

interface SplashScreenProps {
  /** GPS·식당 초기 로드가 끝났는지 여부. */
  ready: boolean;
  /** 320ms 퇴장 전환이 끝나면 호출됩니다(부모에서 언마운트). */
  onFinished: () => void;
}

/**
 * 앱 최초 실행 시 1회만 보여 주는 오프닝(로딩/스플래시) 화면.
 * - 배경은 Android 네이티브 스플래시와 동일한 `#0B0B0D`라 정적 → 움직이는 전환에 번쩍임이 없습니다.
 * - 새 패키지 없이 순수 CSS `@keyframes` + GPU 가속 `transform`/`opacity`만 사용합니다.
 * - 탭 전환이나 위치 검색으로는 다시 뜨지 않습니다(App 최초 마운트에서만 렌더).
 */
export function SplashScreen({ ready, onFinished }: SplashScreenProps) {
  const [exiting, setExiting] = useState(false);
  const startRef = useRef<number>(Date.now());
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;

  // 최소 1,350ms 노출 후 초기 로드가 끝나 있으면, 또는 최대 2,400ms에 도달하면 퇴장을 시작합니다.
  useEffect(() => {
    if (exiting) return;
    const tick = () => {
      const elapsed = Date.now() - startRef.current;
      if (elapsed >= SPLASH_MAX_MS || (elapsed >= SPLASH_MIN_MS && ready)) {
        setExiting(true);
      }
    };
    tick();
    const timer = window.setInterval(tick, 40);
    return () => window.clearInterval(timer);
  }, [exiting, ready]);

  // 320ms 페이드아웃이 끝나면 부모가 DOM에서 완전히 언마운트하도록 알립니다.
  useEffect(() => {
    if (!exiting) return;
    const timer = window.setTimeout(() => onFinishedRef.current(), SPLASH_EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [exiting]);

  return (
    <div
      data-testid="animated-splash"
      data-state={exiting ? 'exiting' : 'visible'}
      role="status"
      aria-label="뭐 먹을래? 실행 중"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#0B0B0D]"
      style={{
        opacity: exiting ? 0 : 1,
        transform: exiting ? 'scale(1.03)' : 'scale(1)',
        transition: `opacity ${SPLASH_EXIT_MS}ms ease-out, transform ${SPLASH_EXIT_MS}ms ease-out`,
        pointerEvents: exiting ? 'none' : 'auto',
        willChange: 'opacity, transform',
      }}
    >
      {/* 은은한 중앙 오렌지 라디얼 글로우 펄스 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div className="splash-glow h-[460px] w-[460px] rounded-full" />
      </div>

      <div className="relative flex flex-col items-center px-6">
        {/* 청키 미니멀 아이콘: 탄성 팝인 → 가벼운 바운스/부유 루프 */}
        <div className="splash-icon-float">
          <img
            src="/icon-512.png"
            alt="뭐 먹을래? 앱 아이콘"
            width={112}
            height={112}
            draggable={false}
            data-testid="splash-icon"
            className="splash-icon h-28 w-28 rounded-[26px] shadow-[0_20px_60px_rgba(255,107,0,0.32)]"
          />
        </div>

        {/* 타이포그래피 */}
        <h1 className="splash-title mt-6 text-3xl font-black tracking-tight text-white">
          뭐 먹을래?
        </h1>
        <p className="splash-sub mt-2 text-sm font-medium text-zinc-400">
          오늘 한 끼, 고민 끝!
        </p>

        {/* 오렌지 3점 바운스 로딩 인디케이터 */}
        <div className="splash-loader mt-5 flex items-center gap-1.5" aria-hidden="true">
          <span className="splash-dot" />
          <span className="splash-dot" />
          <span className="splash-dot" />
        </div>

        {/* 슬림 오렌지 shimmer 프로그레스 바 */}
        <div
          className="splash-bar mt-4 h-1 w-36 overflow-hidden rounded-full bg-white/10"
          aria-hidden="true"
        >
          <div className="splash-bar-fill h-full w-1/2 rounded-full" />
        </div>
      </div>

      {/* 하단 은은한 브랜드 표기 (지침서 개발자 표기 '선우피클') */}
      <div className="splash-brand absolute inset-x-0 bottom-10 text-center text-[11px] font-semibold tracking-[0.18em] text-zinc-600">
        선우피클
      </div>
    </div>
  );
}

export default SplashScreen;
