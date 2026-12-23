import { useEffect, useRef, useState } from 'react';

/** 최소 노출 시간: 레이더 1바퀴(1.6s) 이상 스윕 + 핀 점등을 충분히 감상할 수 있습니다. */
export const SPLASH_MIN_MS = 1750;
/** 최대 노출 시간: GPS·식당 초기 로드가 늦어져도 이 시간에 퇴장을 시작합니다. */
export const SPLASH_MAX_MS = 2600;
/** 퇴장 페이드·줌아웃 320ms: 끝나면 DOM에서 완전히 언마운트합니다. */
export const SPLASH_EXIT_MS = 320;

/** 레이더 본체 크기(px)와 스윕 1회전 시간(ms). */
const RADAR_SIZE = 240;
const RADAR_SPIN_MS = 1600;

/**
 * 맛집 핀 5개: 서로 다른 각도(시계 방향, 0°=오른쪽)와 반경에 배치합니다.
 * 스윕 빔이 해당 각도를 지나는 순간에 맞춰 음수 animation-delay로 위상(t_hit = angle/360 × 1.6s)을 맞춥니다.
 */
const RADAR_PINS = [
  { angle: 35, radius: 62 },
  { angle: 105, radius: 88 },
  { angle: 148, radius: 58 },
  { angle: 215, radius: 70 },
  { angle: 310, radius: 84 },
].map(({ angle, radius }) => {
  const rad = (angle * Math.PI) / 180;
  const hitMs = (angle / 360) * RADAR_SPIN_MS;
  return {
    angle,
    x: Math.round((RADAR_SIZE / 2 + Math.cos(rad) * radius) * 10) / 10,
    y: Math.round((RADAR_SIZE / 2 + Math.sin(rad) * radius) * 10) / 10,
    delay: `${(-(RADAR_SPIN_MS - hitMs) / 1000).toFixed(3)}s`,
  };
});

/** 다크 도시 지도 느낌의 얇은 배경 그리드 좌표(회전 그룹 기준). */
const MAP_V_LINES = Array.from({ length: 14 }, (_, i) => -240 + i * 62);
const MAP_H_LINES = Array.from({ length: 21 }, (_, i) => -240 + i * 68);

interface SplashScreenProps {
  /** GPS·식당 초기 로드가 끝났는지 여부. */
  ready: boolean;
  /** 320ms 퇴장 전환이 끝나면 호출됩니다(부모에서 언마운트). */
  onFinished: () => void;
}

/**
 * 앱 최초 실행 시 1회만 보여 주는 오프닝(로딩/스플래시) 화면 — 실시간 회전 `맛집 레이더 스캔`.
 * - 배경은 Android 네이티브 스플래시와 동일한 `#0B0B0D`라 정적 → 움직이는 전환에 번쩍임이 없습니다.
 * - 새 패키지 없이 순수 CSS `@keyframes` + inline SVG + GPU 가속 `transform`/`opacity`만 사용합니다.
 * - 탭 전환이나 위치 검색으로는 다시 뜨지 않습니다(App 최초 마운트에서만 렌더).
 */
export function SplashScreen({ ready, onFinished }: SplashScreenProps) {
  const [exiting, setExiting] = useState(false);
  const startRef = useRef<number>(Date.now());
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;

  // 최소 1,750ms 노출 후 초기 로드가 끝나 있으면, 또는 최대 2,600ms에 도달하면 퇴장을 시작합니다.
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

  return (
    <div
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

          {/* 바깥으로 퍼지는 동심원 펄스 파동 3개 (시차 루프) */}
          <div className="splash-radar-wave splash-radar-wave-1 absolute inset-0 rounded-full" />
          <div className="splash-radar-wave splash-radar-wave-2 absolute inset-0 rounded-full" />
          <div className="splash-radar-wave splash-radar-wave-3 absolute inset-0 rounded-full" />

          {/* 360° 회전하는 오렌지 레이더 스윕 빔 */}
          <div
            data-testid="radar-sweep"
            className="splash-radar-sweep absolute inset-0 rounded-full"
          />

          {/* 빔이 지나갈 때 톡톡 켜지는 맛집 핀 5개 */}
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
                style={{ ['--pin-delay' as string]: pin.delay }}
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
