import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** 최소 노출 시간: 레이더 1.25바퀴(2.0s) 스윕 + 핀 점등을 충분히 감상할 수 있습니다. */
export const SPLASH_MIN_MS = 2000;
/** 최대 노출 시간: GPS·식당 초기 로드가 늦어져도 이 시간에 퇴장을 시작합니다. */
export const SPLASH_MAX_MS = 3000;
/** 퇴장 페이드·줌아웃 320ms: 끝나면 DOM에서 완전히 언마운트합니다. */
export const SPLASH_EXIT_MS = 320;

/** 레이더 본체 크기(px)와 스윕 1회전 시간(ms). */
const RADAR_SIZE = 240;
const RADAR_SPIN_MS = 1600;
/** 동심원 펄스 파동 3개: 1.6s 주기를 3등분한 시차(약 533ms)로 순차 발사합니다. */
const WAVE_COUNT = 3;
const WAVE_STAGGER_MS = RADAR_SPIN_MS / WAVE_COUNT;
/** 핀 외부 핑 링이 퍼지며 사라지는 시간(주기 1.6s의 22%). */
const PIN_RING_MS = RADAR_SPIN_MS * 0.22;
/** 작은 오렌지 3점 바운스: 1회 주기와 점별 시차. */
const DOT_MS = 1050;
const DOT_STAGGER_MS = 150;
/** 타이틀·서브·브랜드 등장 시간과 순차 지연. */
const RISE_MS = 420;
const RISE_DELAYS_MS = [200, 320, 480];

/**
 * 맛집 핀 5개: 서로 다른 각도(시계 방향, 0°=오른쪽)와 반경에 배치합니다.
 * 스윕 빔의 리딩 에지가 화면에서 정확히 이 각도(0°=오른쪽)를 가리키는 순간이
 * 핀 점등 시각(t_hit = angle/360 × 1.6s)이라, 같은 rAF 경과 시간으로 100% 동기화됩니다.
 */
const RADAR_PINS = [
  { angle: 35, radius: 62 },
  { angle: 105, radius: 88 },
  { angle: 148, radius: 58 },
  { angle: 215, radius: 70 },
  { angle: 310, radius: 84 },
].map(({ angle, radius }) => {
  const rad = (angle * Math.PI) / 180;
  return {
    angle,
    x: Math.round((RADAR_SIZE / 2 + Math.cos(rad) * radius) * 10) / 10,
    y: Math.round((RADAR_SIZE / 2 + Math.sin(rad) * radius) * 10) / 10,
  };
});

/** 다크 도시 지도 느낌의 얇은 배경 그리드 좌표(회전 그룹 기준). */
const MAP_V_LINES = Array.from({ length: 14 }, (_, i) => -240 + i * 62);
const MAP_H_LINES = Array.from({ length: 21 }, (_, i) => -240 + i * 68);

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const positiveMod = (value: number, mod: number) => ((value % mod) + mod) % mod;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

interface SplashScreenProps {
  /** GPS·식당 초기 로드가 끝났는지 여부. */
  ready: boolean;
  /** 320ms 퇴장 전환이 끝나면 호출됩니다(부모에서 언마운트). */
  onFinished: () => void;
}

/**
 * 앱 최초 실행 시 1회만 보여 주는 오프닝(로딩/스플래시) 화면 — 실시간 회전 `맛집 레이더 스캔`.
 * - 배경은 Android 네이티브 스플래시와 동일한 `#0B0B0D`라 정적 → 움직이는 전환에 번쩍임이 없습니다.
 * - 새 패키지 없이 `requestAnimationFrame` JS 루프가 매 프레임 경과 시간을 직접 계산해
 *   스윕 빔 회전(`style.transform = rotate(...)`), 펄스 파동 3개, 맛집 핀 5개 점등(코어 opacity +
 *   외부 핑 링 scale/opacity)을 동기화합니다. CSS `@keyframes`·`prefers-reduced-motion`·
 *   갤럭시 절전/애니메이션 줄이기 설정에 전혀 영향을 받지 않습니다.
 * - 스윕 빔은 CSS `conic-gradient` 대신 모든 Android WebView GPU에서 확실히 그려지는 inline SVG
 *   부채꼴 `<path>`(오렌지 `<radialGradient>` + `<linearGradient>` 꼬리 페이드 + 밝은 리딩 에지 선)로 렌더링합니다.
 * - 탭 전환이나 위치 검색으로는 다시 뜨지 않습니다(App 최초 마운트에서만 렌더).
 */
export function SplashScreen({ ready, onFinished }: SplashScreenProps) {
  const [exiting, setExiting] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const startRef = useRef<number>(Date.now());
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;

  // 최소 2,000ms 노출 후 초기 로드가 끝나 있으면, 또는 최대 3,000ms에 도달하면 퇴장을 시작합니다.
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

  // 320ms 페이드·줌아웃이 끝나면 부모가 DOM에서 완전히 언마운트하도록 알립니다.
  useEffect(() => {
    if (!exiting) return;
    const timer = window.setTimeout(() => onFinishedRef.current(), SPLASH_EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [exiting]);

  // requestAnimationFrame JS 루프: 스윕 회전·파동 3개·핀 5개 점등·코어/본체 펄스·타이틀·점을
  // 모두 같은 elapsed(ms)로 매 프레임 직접 계산해 DOM style에 반영합니다(CSS 애니메이션 0% 의존).
  // useLayoutEffect에서 첫 프레임(elapsed=0)을 동기로 적용해 첫 페인트부터 올바른 초기 상태로 그립니다.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const sweep = root.querySelector<HTMLElement>('[data-testid="radar-sweep"]');
    const radar = root.querySelector<HTMLElement>('.splash-radar');
    const coreBadge = root.querySelector<HTMLElement>('.splash-radar-core');
    const waves = Array.from(root.querySelectorAll<HTMLElement>('[data-testid="radar-wave"]'));
    const pins = Array.from(root.querySelectorAll<HTMLElement>('[data-testid="radar-pin"]')).map((el) => ({
      angle: Number(el.getAttribute('data-angle') ?? '0'),
      ring: el.querySelector<HTMLElement>('.splash-radar-pin-ring'),
      core: el.querySelector<HTMLElement>('.splash-radar-pin-core'),
    }));
    const dots = Array.from(root.querySelectorAll<HTMLElement>('.splash-dot'));
    const riseEls = [
      root.querySelector<HTMLElement>('.splash-title'),
      root.querySelector<HTMLElement>('.splash-sub'),
      root.querySelector<HTMLElement>('.splash-brand'),
    ];

    const start = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const elapsed = Math.max(0, now - start);
      // 1.6s 주기 삼각/코사인 펄스(본체 breathing·중앙 코어 pulse 공용)
      const cycle = positiveMod(elapsed, RADAR_SPIN_MS);
      const pulse = 0.5 - 0.5 * Math.cos((2 * Math.PI * cycle) / RADAR_SPIN_MS);

      // 1) 스윕 빔 회전: angle = ((elapsed % 1600) / 1600) × 360 → 실제 DOM transform 직접 갱신
      const angle = (cycle / RADAR_SPIN_MS) * 360;
      if (sweep) sweep.style.transform = `rotate(${angle.toFixed(2)}deg)`;

      // 2) 레이더 본체 breathing(scale 1 ↔ 1.02) · 중앙 코어 pulse(scale 1 ↔ 1.07)
      if (radar) radar.style.transform = `scale(${(1 + 0.02 * pulse).toFixed(4)})`;
      if (coreBadge) coreBadge.style.transform = `scale(${(1 + 0.07 * pulse).toFixed(4)})`;

      // 3) 동심원 펄스 파동 3개: scale 0.15 → 1.05 · opacity 0.65 → 0.2(68%) → 0, 시차 0/533/1066ms
      for (let i = 0; i < waves.length; i += 1) {
        const local = positiveMod(elapsed - i * WAVE_STAGGER_MS, RADAR_SPIN_MS);
        const p = local / RADAR_SPIN_MS;
        const scale = 0.15 + 0.9 * easeOutCubic(p);
        const opacity = p <= 0.68 ? 0.65 - 0.45 * (p / 0.68) : 0.2 * (1 - (p - 0.68) / 0.32);
        waves[i].style.transform = `scale(${scale.toFixed(4)})`;
        waves[i].style.opacity = opacity.toFixed(3);
      }

      // 4) 맛집 핀 5개: 빔 리딩 에지가 핀 각도를 지나는 순간(since=0)에 맞춰 코어·핑 링을 직접 계산
      for (let i = 0; i < pins.length; i += 1) {
        const pin = pins[i];
        const hitMs = (pin.angle / 360) * RADAR_SPIN_MS;
        const since = positiveMod(elapsed - hitMs, RADAR_SPIN_MS);

        // 코어: scale 1.6→1.32→1.05→0.92, opacity 1→1→0.82→0.38 (빔 통과 직후가 가장 밝음)
        const t = since / RADAR_SPIN_MS;
        let coreScale: number;
        let coreOpacity: number;
        if (t < 0.1) {
          const q = t / 0.1;
          coreScale = 1.6 + (1.32 - 1.6) * q;
          coreOpacity = 1;
        } else if (t < 0.38) {
          const q = (t - 0.1) / 0.28;
          coreScale = 1.32 + (1.05 - 1.32) * q;
          coreOpacity = 1 + (0.82 - 1) * q;
        } else {
          const q = (t - 0.38) / 0.62;
          coreScale = 1.05 + (0.92 - 1.05) * q;
          coreOpacity = 0.82 + (0.38 - 0.82) * q;
        }
        if (pin.core) {
          pin.core.style.transform = `scale(${coreScale.toFixed(3)})`;
          pin.core.style.opacity = coreOpacity.toFixed(3);
        }

        // 외부 핑 링: 352ms 동안 scale 0.5→1.75, opacity 1→0으로 퍼지며 사라짐
        if (pin.ring) {
          if (since < PIN_RING_MS) {
            const r = since / PIN_RING_MS;
            const re = easeOutCubic(r);
            pin.ring.style.transform = `scale(${(0.5 + 1.25 * re).toFixed(3)})`;
            pin.ring.style.opacity = (1 - r).toFixed(3);
          } else {
            pin.ring.style.transform = 'scale(1.75)';
            pin.ring.style.opacity = '0';
          }
        }
      }

      // 5) 타이틀·서브·브랜드 상승 등장(420ms, 지연 200/320/480ms)
      for (let i = 0; i < riseEls.length; i += 1) {
        const el = riseEls[i];
        if (!el) continue;
        const t = clamp01((elapsed - RISE_DELAYS_MS[i]) / RISE_MS);
        const e = easeOutCubic(t);
        el.style.opacity = e.toFixed(3);
        el.style.transform = `translateY(${(10 * (1 - e)).toFixed(2)}px)`;
      }

      // 6) 작은 오렌지 3점 바운스(1,050ms 주기, 시차 0/150/300ms)
      for (let i = 0; i < dots.length; i += 1) {
        const p = positiveMod(elapsed - i * DOT_STAGGER_MS, DOT_MS) / DOT_MS;
        let y = 0;
        let o = 0.45;
        if (p <= 0.4) {
          const q = p / 0.4;
          y = -5 * easeOutCubic(q);
          o = 0.45 + 0.55 * q;
        } else if (p <= 0.8) {
          const q = (p - 0.4) / 0.4;
          y = -5 * (1 - easeOutCubic(q));
          o = 1 - 0.55 * q;
        }
        dots[i].style.transform = `translateY(${y.toFixed(2)}px)`;
        dots[i].style.opacity = o.toFixed(3);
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
      aria-label="뭐 먹을래? 주변 맛집 스캔 중"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#0B0B0D]"
      style={{
        opacity: exiting ? 0 : 1,
        transform: exiting ? 'scale(0.96)' : 'scale(1)',
        transition: `opacity ${SPLASH_EXIT_MS}ms ease-out, transform ${SPLASH_EXIT_MS}ms ease-out`,
        pointerEvents: exiting ? 'none' : 'auto',
        willChange: 'opacity, transform',
      }}
    >
      {/* 배경: 은은한 다크 도시 지도 그리드 (수평/수직/대각선) */}
      <svg
        aria-hidden="true"
        className="splash-map pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 390 844"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <g transform="rotate(-14 195 422)">
          {MAP_V_LINES.map((x) => (
            <line
              key={`v-${x}`}
              x1={x}
              y1={-260}
              x2={x}
              y2={1100}
              stroke="rgba(255,255,255,0.045)"
              strokeWidth="1"
            />
          ))}
          {MAP_H_LINES.map((y) => (
            <line
              key={`h-${y}`}
              x1={-280}
              y1={y}
              x2={680}
              y2={y}
              stroke="rgba(255,255,255,0.045)"
              strokeWidth="1"
            />
          ))}
        </g>
        {/* 대각선 도로 느낌의 굵은 라인 몇 개 */}
        <line x1="-40" y1="120" x2="430" y2="640" stroke="rgba(255,255,255,0.06)" strokeWidth="1.4" />
        <line x1="-30" y1="700" x2="420" y2="40" stroke="rgba(255,255,255,0.05)" strokeWidth="1.2" />
        <line x1="380" y1="50" x2="-20" y2="470" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
      </svg>

      {/* 가장자리 비네트 페이드 */}
      <div aria-hidden="true" className="splash-vignette pointer-events-none absolute inset-0" />

      <div className="relative flex flex-col items-center px-6">
        {/* 움직이는 레이더 본체 */}
        <div
          aria-hidden="true"
          className="splash-radar relative h-[240px] w-[240px] rounded-full"
        >
          {/* 동심원 가이드 링 3개 (외곽 → 중간 → 안쪽) */}
          <div className="splash-radar-ring splash-radar-ring-outer absolute inset-0 rounded-full" />
          <div className="splash-radar-ring splash-radar-ring-mid absolute left-1/2 top-1/2 h-[68%] w-[68%] -translate-x-1/2 -translate-y-1/2 rounded-full" />
          <div className="splash-radar-ring splash-radar-ring-inner absolute left-1/2 top-1/2 h-[38%] w-[38%] -translate-x-1/2 -translate-y-1/2 rounded-full" />

          {/* 십자 크로스헤어 라인 */}
          <div className="splash-radar-cross-h absolute left-0 right-0 top-1/2 h-px -translate-y-1/2" />
          <div className="splash-radar-cross-v absolute bottom-0 left-1/2 top-0 w-px -translate-x-1/2" />

          {/* 바깥으로 퍼지는 동심원 펄스 파동 3개 (rAF가 매 프레임 scale/opacity 갱신) */}
          {Array.from({ length: WAVE_COUNT }, (_, i) => (
            <div
              key={`wave-${i}`}
              data-testid="radar-wave"
              className={`splash-radar-wave splash-radar-wave-${i + 1} absolute inset-0 rounded-full`}
            />
          ))}

          {/* 360° 회전하는 오렌지 레이더 스윕 빔: inline SVG 부채꼴 + 밝은 리딩 에지 선.
              회전은 rAF 루프가 매 프레임 DOM style.transform = rotate(${angle}deg)로 직접 갱신합니다. */}
          <div
            data-testid="radar-sweep"
            className="splash-radar-sweep absolute inset-0 rounded-full"
          >
            <svg
              aria-hidden="true"
              className="splash-radar-beam-svg block h-full w-full"
              viewBox={`0 0 ${RADAR_SIZE} ${RADAR_SIZE}`}
              width={RADAR_SIZE}
              height={RADAR_SIZE}
              fill="none"
            >
              <defs>
                {/* 중심은 55% 투명도, 바깥 62%부터 100%로 짙어지는 라디얼 마스크 */}
                <radialGradient
                  id="splash-beam-mask-grad"
                  cx="120"
                  cy="120"
                  r="120"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
                  <stop offset="62%" stopColor="#ffffff" stopOpacity="1" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="1" />
                </radialGradient>
                <mask id="splash-beam-radial-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="240">
                  <rect x="0" y="0" width="240" height="240" fill="url(#splash-beam-mask-grad)" />
                </mask>
                {/* 부채꼴 꼬리(뒤쪽 -85°) → 리딩 에지(0°) 방향으로 짙어지는 오렌지 그라디언트 */}
                <radialGradient
                  id="splash-beam-radial"
                  cx="120"
                  cy="120"
                  r="120"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="#ffbe78" stopOpacity="0.22" />
                  <stop offset="45%" stopColor="#ff8a2a" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#ff6b00" stopOpacity="0.9" />
                </radialGradient>
                <linearGradient
                  id="splash-beam-tail"
                  x1="132"
                  y1="6"
                  x2="240"
                  y2="120"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="#ff6b00" stopOpacity="0" />
                  <stop offset="42%" stopColor="#ff6b00" stopOpacity="0.14" />
                  <stop offset="82%" stopColor="#ff7a12" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="#ffbe78" stopOpacity="0.9" />
                </linearGradient>
                {/* 밝은 리딩 에지 선(중심 → 끝단) 그라디언트 */}
                <linearGradient
                  id="splash-beam-edge"
                  x1="120"
                  y1="120"
                  x2="240"
                  y2="120"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="#ff9a3d" stopOpacity="0.2" />
                  <stop offset="60%" stopColor="#ffbe78" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#fff1df" stopOpacity="1" />
                </linearGradient>
                <radialGradient id="splash-beam-tip" cx="0.5" cy="0.5" r="0.5">
                  <stop offset="0%" stopColor="#fff4e6" stopOpacity="1" />
                  <stop offset="40%" stopColor="#ffbe78" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#ff6b00" stopOpacity="0" />
                </radialGradient>
              </defs>
              <g mask="url(#splash-beam-radial-mask)">
                {/* 85° 부채꼴 빔: 리딩 에지는 +x(오른쪽, 0°) 방향, 꼬리는 뒤쪽 -85° */}
                <path
                  data-testid="radar-beam-path"
                  d="M120 120 L130.5 0.5 A120 120 0 0 1 240 120 Z"
                  fill="url(#splash-beam-radial)"
                  opacity="0.55"
                />
                <path
                  d="M120 120 L130.5 0.5 A120 120 0 0 1 240 120 Z"
                  fill="url(#splash-beam-tail)"
                />
              </g>
              {/* 밝은 리딩 에지 선 + 끝단 글로우 */}
              <line
                data-testid="radar-beam-edge"
                x1="120"
                y1="120"
                x2="238"
                y2="120"
                stroke="url(#splash-beam-edge)"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle cx="238" cy="120" r="10" fill="url(#splash-beam-tip)" opacity="0.85" />
              <circle cx="238" cy="120" r="2.6" fill="#fff1df" />
            </svg>
          </div>

          {/* 빔이 지나갈 때 톡톡 켜지는 맛집 핀 5개 (rAF가 매 프레임 코어/링 직접 갱신) */}
          {RADAR_PINS.map((pin) => (
            <div
              key={pin.angle}
              className="absolute"
              style={{ left: `${pin.x}px`, top: `${pin.y}px` }}
            >
              <div
                data-testid="radar-pin"
                data-angle={pin.angle}
                className="splash-radar-pin"
              >
                <span className="splash-radar-pin-ring" />
                <span className="splash-radar-pin-core" />
              </div>
            </div>
          ))}

          {/* 중앙 코어: 오렌지 글로우 배지 + 흰색 ? */}
          <div className="splash-radar-core">
            <span className="splash-radar-core-q">?</span>
          </div>
        </div>

        {/* 타이포그래피 */}
        <h1 className="splash-title mt-8 text-3xl font-black tracking-tight text-white">
          뭐 먹을래?
        </h1>
        <div className="splash-sub mt-2.5 flex items-center gap-2">
          <p className="text-sm font-medium text-zinc-400">주변 맛집 스캔 중...</p>
          <span className="splash-loader flex items-center gap-1" aria-hidden="true">
            <span className="splash-dot" />
            <span className="splash-dot" />
            <span className="splash-dot" />
          </span>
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
