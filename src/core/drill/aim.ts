// 에임 드릴 (SPEC 5.3). 표적이 나타나 잠시 최대 크기를 유지하다 줄어들며 사라진다. 좌클릭으로 맞힌다.

import { distance, type Bounds, type Point } from "./cursor";
import { nextRange, type RngState } from "./rng";

export interface AimConfig extends Bounds {
  durationMs: number;
  spawnIntervalMs: number;
  targetLifeMs: number;
  /** 표적 최대 반지름의 하한·상한 (화면 높이에 대한 비율) */
  minRadiusRatio: number;
  maxRadiusRatio: number;
  /** 수명 중 최대 크기를 유지하는 앞부분 비율 (0~1), 나머지 동안 0까지 줄어듦 */
  holdRatio: number;
}

export const DEFAULT_AIM_CONFIG: Omit<AimConfig, "width" | "height"> = {
  durationMs: 30_000,
  spawnIntervalMs: 800,
  targetLifeMs: 2_500,
  minRadiusRatio: 0.025,
  maxRadiusRatio: 0.045,
  holdRatio: 0.4,
};

export interface AimTarget extends Point {
  id: number;
  maxRadius: number;
  bornAt: number;
}

export interface AimState {
  timeMs: number;
  rng: RngState;
  nextSpawnAt: number;
  nextId: number;
  targets: AimTarget[];
  hits: number;
  misses: number;
  expired: number;
  reactionSumMs: number;
}

export function createAim(seed: RngState): AimState {
  return {
    timeMs: 0,
    rng: seed,
    nextSpawnAt: 0,
    nextId: 1,
    targets: [],
    hits: 0,
    misses: 0,
    expired: 0,
    reactionSumMs: 0,
  };
}

export function aimFinished(state: AimState, cfg: AimConfig): boolean {
  return state.timeMs >= cfg.durationMs;
}

/** 표적의 현재 반지름: holdRatio 동안 최대, 이후 수명이 끝날 때까지 선형으로 줄어듦 */
export function targetRadius(t: AimTarget, timeMs: number, cfg: AimConfig): number {
  const f = (timeMs - t.bornAt) / cfg.targetLifeMs;
  if (f <= cfg.holdRatio) return t.maxRadius;
  return Math.max(0, t.maxRadius * (1 - (f - cfg.holdRatio) / (1 - cfg.holdRatio)));
}

function spawn(state: AimState, cfg: AimConfig): AimState {
  const [r, rng1] = nextRange(state.rng, cfg.minRadiusRatio * cfg.height, cfg.maxRadiusRatio * cfg.height);
  const [x, rng2] = nextRange(rng1, r, cfg.width - r);
  const [y, rng] = nextRange(rng2, r, cfg.height - r);
  const target: AimTarget = { id: state.nextId, x, y, maxRadius: r, bornAt: state.nextSpawnAt };
  return {
    ...state,
    rng,
    nextId: state.nextId + 1,
    nextSpawnAt: state.nextSpawnAt + cfg.spawnIntervalMs,
    targets: [...state.targets, target],
  };
}

/** 시간을 dtMs 만큼 진행: 표적 생성·만료 */
export function aimTick(state: AimState, cfg: AimConfig, dtMs: number): AimState {
  if (aimFinished(state, cfg)) return state;
  const timeMs = Math.min(cfg.durationMs, state.timeMs + dtMs);
  let s = state;
  while (s.nextSpawnAt <= timeMs && s.nextSpawnAt < cfg.durationMs) s = spawn(s, cfg);
  const alive = s.targets.filter((t) => t.bornAt + cfg.targetLifeMs > timeMs);
  return { ...s, timeMs, targets: alive, expired: s.expired + (s.targets.length - alive.length) };
}

/** 좌클릭: 가장 나중에 생긴 표적부터 맞았는지 확인 */
export function aimClick(state: AimState, cfg: AimConfig, at: Point): AimState {
  if (aimFinished(state, cfg)) return state;
  const hit = [...state.targets]
    .reverse()
    .find((t) => distance(t, at) <= targetRadius(t, state.timeMs, cfg));
  if (!hit) return { ...state, misses: state.misses + 1 };
  return {
    ...state,
    targets: state.targets.filter((t) => t.id !== hit.id),
    hits: state.hits + 1,
    reactionSumMs: state.reactionSumMs + (state.timeMs - hit.bornAt),
  };
}

export interface AimResult {
  hits: number;
  misses: number;
  expired: number;
  /** hits / (hits + misses + expired) */
  accuracy: number;
  avgReactionSec: number;
}

export function aimResult(state: AimState): AimResult {
  const attempts = state.hits + state.misses + state.expired;
  return {
    hits: state.hits,
    misses: state.misses,
    expired: state.expired,
    accuracy: attempts === 0 ? 0 : state.hits / attempts,
    avgReactionSec: state.hits === 0 ? 0 : state.reactionSumMs / state.hits / 1000,
  };
}
