import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** 최소 노출 시간: 실제 앱처럼 답답하지 않게 짧게 보여 줍니다. */
export const SPLASH_MIN_MS = 900;
/** 최대 노출 시간: GPS·식당 초기 로드가 늦어져도 이 시간에 퇴장을 시작합니다. */
export const SPLASH_MAX_MS = 2200;
/** 퇴장 페이드 220ms: 끝나면 DOM에서 완전히 언마운트합니다. */
export const SPLASH_EXIT_MS = 220;

/** 얇은 원형 스피너 1회전 시간(ms). */
const SPINNER_MS = 650;
/** 첫 등장 페이드 시간(ms). */
const ENTER_MS = 180;

interface SplashScreenProps {
  /** GPS·식당 초기 로드가 끝났는지 여부. */
  ready: boolean;
  /** 220ms 퇴장 페이드가 끝나면 호출됩니다(부모에서 언마운트). */
  onFinished: () => void;
}

/**
 * 앱 최초 실행 시 1회만 보여 주는 오프닝 화면 — 배민·당근·토스처럼 담백한 미니멀 로딩.
 * - 배경은 OS 라이트/다크 토큰(`--bg`)과 같은 단색(라이트 #FFFFFF / 다크 #111214)으로,
 *   Android 네이티브 스플래시(`values/`·`values-night/` styles.xml)와 색이 이어져 번쩍임이 없습니다.
 * - 중앙에는 둥근 사각형 앱 아이콘(76px) + `뭐 먹을래?` 타이포 + 얇은 원형 스피너(16px)와
 *   `주변 식당을 찾는 중` 문구만 배치합니다. 지도 그리드·링·빔·핀·글로우·그림자·이모지는 없습니다.
 * - 스피너 회전과 첫 등장 페이드는 `requestAnimationFrame` JS 루프가 매 프레임 직접 갱신하므로
 *   CSS `@keyframes`·`prefers-reduced-motion`·갤럭시 애니메이션 줄이기 설정에도 항상 동작합니다.
 * - 탭 전환이나 위치 검색으로는 다시 뜨지 않습니다(App 최초 마운트에서만 렌더).
 */
export function SplashScreen({ ready, onFinished }: SplashScreenProps) {
  const [exiting, setExiting] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const startRef = useRef<number>(Date.now());
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;

  // 최소 900ms 노출 후 초기 로드가 끝나 있으면, 또는 최대 2,200ms에 도달하면 퇴장을 시작합니다.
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

  // 220ms 페이드가 끝나면 부모가 DOM에서 완전히 언마운트하도록 알립니다.
  useEffect(() => {
    if (!exiting) return;
    const timer = window.setTimeout(() => onFinishedRef.current(), SPLASH_EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [exiting]);

  // requestAnimationFrame 루프: 스피너 회전 + 콘텐츠 첫 등장 페이드만 담당합니다.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const spinner = root.querySelector<HTMLElement>('[data-testid="splash-spinner"]');
    const content = root.querySelector<HTMLElement>('[data-testid="splash-content"]');
    const start = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const elapsed = Math.max(0, now - start);
      const angle = ((elapsed % SPINNER_MS) / SPINNER_MS) * 360;
      if (spinner) spinner.style.transform = `rotate(${angle.toFixed(2)}deg)`;
      if (content) {
        const enter = Math.min(1, elapsed / ENTER_MS);
        content.style.opacity = enter.toFixed(3);
      }
      rafId = window.requestAnimationFrame(frame);
    };

    frame(start);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      ref={rootRef}
      data-testid="animated-splash"
      data-state={exiting ? 'exiting' : 'visible'}
      role="status"
      aria-label="뭐 먹을래? 주변 식당을 찾는 중"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-bg px-6"
      style={{
        opacity: exiting ? 0 : 1,
        transition: `opacity ${SPLASH_EXIT_MS}ms ease-out`,
        pointerEvents: exiting ? 'none' : 'auto',
        willChange: 'opacity',
      }}
    >
      <div
        data-testid="splash-content"
        className="flex flex-col items-center"
        style={{ opacity: 0 }}
      >
        <img
          src="./icon-512.png"
          alt=""
          aria-hidden="true"
          draggable={false}
          className="h-[76px] w-[76px] rounded-[20px] object-cover"
        />
        <h1 className="mt-5 text-[22px] font-extrabold tracking-tight text-ink">뭐 먹을래?</h1>
        <div className="mt-3.5 flex items-center gap-2">
          <span
            data-testid="splash-spinner"
            className="splash-spinner"
            aria-hidden="true"
          />
          <p className="text-[13px] font-medium text-ink-sub">주변 식당을 찾는 중</p>
        </div>
      </div>

      {/* 하단 은은한 브랜드 표기 (지침서 개발자 표기 '선우피클') */}
      <div className="absolute inset-x-0 bottom-10 text-center text-[11px] font-medium tracking-[0.12em] text-ink-muted">
        선우피클
      </div>
    </div>
  );
}

export default SplashScreen;
