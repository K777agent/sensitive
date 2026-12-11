// 프레임 측정 (SPEC 5.6). 프레임 간격(ms) 목록으로 FPS 통계를 낸다.

export interface FrameStats {
  frames: number;
  /** 주사율 간격 추정 (중앙값, ms) */
  refreshMs: number;
  refreshFps: number;
  avgFps: number;
  /** 99번째 백분위 프레임 간격 기준 FPS */
  low1Fps: number;
  maxFrameMs: number;
  /** 간격이 주사율 간격의 1.5배를 넘은 프레임 수 */
  dropped: number;
  /** 통과: 끊긴 프레임 ≤ 1%, 1% low ≥ 주사율의 90% */
  ok: boolean;
}

export const DROP_FACTOR = 1.5;

function percentile(sorted: number[], p: number): number {
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[i];
}

/** 프레임이 하나도 없으면 null */
export function summarizeFrames(intervalsMs: readonly number[]): FrameStats | null {
  const xs = intervalsMs.filter((x) => Number.isFinite(x) && x > 0);
  if (xs.length === 0) return null;
  const sorted = [...xs].sort((a, b) => a - b);
  const refreshMs = percentile(sorted, 0.5);
  const avgMs = xs.reduce((a, b) => a + b, 0) / xs.length;
  const p99 = percentile(sorted, 0.99);
  const dropped = xs.filter((x) => x > refreshMs * DROP_FACTOR).length;
  const refreshFps = 1000 / refreshMs;
  const low1Fps = 1000 / p99;
  return {
    frames: xs.length,
    refreshMs,
    refreshFps,
    avgFps: 1000 / avgMs,
    low1Fps,
    maxFrameMs: sorted[sorted.length - 1],
    dropped,
    ok: dropped <= xs.length * 0.01 && low1Fps >= refreshFps * 0.9,
  };
}

/** 최근 windowMs 동안의 FPS (HUD 용). 뒤에서부터 간격을 더해 windowMs 를 채운다 */
export function recentFps(intervalsMs: readonly number[], windowMs = 1000): number | null {
  let sum = 0;
  let n = 0;
  for (let i = intervalsMs.length - 1; i >= 0 && sum < windowMs; i--) {
    sum += intervalsMs[i];
    n++;
  }
  return n === 0 || sum === 0 ? null : (n * 1000) / sum;
}
