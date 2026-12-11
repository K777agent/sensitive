// 카이팅 드릴 (SPEC 5.3).
// 우클릭: 이동. 좌클릭(적 위): 사거리 안이면 공격, 밖이면 다가간 뒤 공격 (클릭 1번 = 공격 1번).
// 공격 후 쿨다운 동안 이동해 쫓아오는 적과 거리를 벌려야 맞지 않는다.

import { clamp, distance, type Bounds, type Point } from "./cursor";
import { nextRandom, nextRange, type RngState } from "./rng";

export interface KitingConfig extends Bounds {
  durationMs: number;
  playerRadius: number;
  playerSpeed: number; // px/s
  attackRange: number; // 중심 간 거리
  attackCooldownMs: number;
  enemyCount: number;
  enemyRadius: number;
  enemySpeed: number; // px/s
  enemyHp: number;
  contactDamage: number;
  contactCooldownMs: number; // 같은 적이 다시 때리기까지
  clickSlack: number; // 적 클릭 판정 여유(px)
}

export const DEFAULT_KITING_CONFIG: Omit<KitingConfig, "width" | "height"> = {
  durationMs: 30_000,
  playerRadius: 14,
  playerSpeed: 320,
  attackRange: 190,
  attackCooldownMs: 850,
  enemyCount: 3,
  enemyRadius: 16,
  enemySpeed: 130,
  enemyHp: 3,
  contactDamage: 10,
  contactCooldownMs: 600,
  clickSlack: 6,
};

/** 시뮬레이션 최대 한 걸음 (ms). 큰 dt 는 나눠서 계산해 결과가 프레임률에 덜 흔들리게 한다 */
const MAX_SUBSTEP_MS = 16;

export interface Enemy extends Point {
  id: number;
  hp: number;
  nextContactAt: number;
}

export interface KitingState {
  timeMs: number;
  rng: RngState;
  player: Point;
  moveTo: Point | null;
  attackTargetId: number | null;
  attackReadyAt: number;
  enemies: Enemy[];
  nextEnemyId: number;
  hits: number;
  kills: number;
  damageTaken: number;
  misclicks: number;
}

function spawnEnemy(state: KitingState, cfg: KitingConfig): KitingState {
  const [side, rng1] = nextRandom(state.rng);
  const [t, rng] = nextRange(rng1, 0, 1);
  const r = cfg.enemyRadius;
  const edge = Math.floor(side * 4);
  const pos: Point =
    edge === 0 ? { x: t * cfg.width, y: r }
    : edge === 1 ? { x: cfg.width - r, y: t * cfg.height }
    : edge === 2 ? { x: t * cfg.width, y: cfg.height - r }
    : { x: r, y: t * cfg.height };
  const enemy: Enemy = { id: state.nextEnemyId, ...pos, hp: cfg.enemyHp, nextContactAt: 0 };
  return { ...state, rng, nextEnemyId: state.nextEnemyId + 1, enemies: [...state.enemies, enemy] };
}

export function createKiting(seed: RngState, cfg: KitingConfig): KitingState {
  let s: KitingState = {
    timeMs: 0,
    rng: seed,
    player: { x: cfg.width / 2, y: cfg.height / 2 },
    moveTo: null,
    attackTargetId: null,
    attackReadyAt: 0,
    enemies: [],
    nextEnemyId: 1,
    hits: 0,
    kills: 0,
    damageTaken: 0,
    misclicks: 0,
  };
  for (let i = 0; i < cfg.enemyCount; i++) s = spawnEnemy(s, cfg);
  return s;
}

export function kitingFinished(state: KitingState, cfg: KitingConfig): boolean {
  return state.timeMs >= cfg.durationMs;
}

/** 우클릭: 이동 명령 (공격 명령 취소) */
export function kitingMove(state: KitingState, cfg: KitingConfig, at: Point): KitingState {
  if (kitingFinished(state, cfg)) return state;
  return {
    ...state,
    moveTo: { x: clamp(at.x, 0, cfg.width), y: clamp(at.y, 0, cfg.height) },
    attackTargetId: null,
  };
}

/** 좌클릭: 적 위면 공격 명령, 아니면 잘못 누른 클릭 */
export function kitingAttack(state: KitingState, cfg: KitingConfig, at: Point): KitingState {
  if (kitingFinished(state, cfg)) return state;
  const target = state.enemies.find((e) => distance(e, at) <= cfg.enemyRadius + cfg.clickSlack);
  if (!target) return { ...state, misclicks: state.misclicks + 1 };
  return { ...state, attackTargetId: target.id, moveTo: null };
}

function stepToward(from: Point, to: Point, maxDist: number): Point {
  const d = distance(from, to);
  if (d <= maxDist || d === 0) return { ...to };
  return { x: from.x + ((to.x - from.x) / d) * maxDist, y: from.y + ((to.y - from.y) / d) * maxDist };
}

function substep(state: KitingState, cfg: KitingConfig, dtMs: number): KitingState {
  const timeMs = state.timeMs + dtMs;
  const playerStep = (cfg.playerSpeed * dtMs) / 1000;
  let s: KitingState = { ...state, timeMs };

  // 1. 플레이어: 공격 명령 → 사거리까지 접근 후 쿨다운이 되면 공격 / 이동 명령 → 이동
  const target = s.enemies.find((e) => e.id === s.attackTargetId);
  if (s.attackTargetId !== null && !target) s = { ...s, attackTargetId: null };
  if (target) {
    if (distance(s.player, target) > cfg.attackRange) {
      const approach = distance(s.player, target) - cfg.attackRange;
      s = { ...s, player: stepToward(s.player, target, Math.min(playerStep, approach)) };
    } else if (timeMs >= s.attackReadyAt) {
      const hp = target.hp - 1;
      s = {
        ...s,
        hits: s.hits + 1,
        attackReadyAt: timeMs + cfg.attackCooldownMs,
        attackTargetId: null,
        enemies: s.enemies.map((e) => (e.id === target.id ? { ...e, hp } : e)),
      };
      if (hp <= 0) {
        s = { ...s, kills: s.kills + 1, enemies: s.enemies.filter((e) => e.id !== target.id) };
        s = spawnEnemy(s, cfg);
      }
    }
  } else if (s.moveTo) {
    const player = stepToward(s.player, s.moveTo, playerStep);
    const arrived = player.x === s.moveTo.x && player.y === s.moveTo.y;
    s = { ...s, player, moveTo: arrived ? null : s.moveTo };
  }

  // 2. 적: 플레이어 쪽으로 이동, 닿으면 피해
  const enemyStep = (cfg.enemySpeed * dtMs) / 1000;
  const touch = cfg.playerRadius + cfg.enemyRadius;
  let damage = 0;
  const enemies = s.enemies.map((e) => {
    const pos = distance(e, s.player) > touch ? stepToward(e, s.player, Math.min(enemyStep, distance(e, s.player) - touch)) : e;
    const moved = { ...e, x: pos.x, y: pos.y };
    if (distance(moved, s.player) <= touch + 0.001 && timeMs >= moved.nextContactAt) {
      damage += cfg.contactDamage;
      return { ...moved, nextContactAt: timeMs + cfg.contactCooldownMs };
    }
    return moved;
  });
  return { ...s, enemies, damageTaken: s.damageTaken + damage };
}

/** 시간을 dtMs 만큼 진행 */
export function kitingTick(state: KitingState, cfg: KitingConfig, dtMs: number): KitingState {
  let s = state;
  let left = Math.min(dtMs, cfg.durationMs - s.timeMs);
  while (left > 0) {
    const dt = Math.min(MAX_SUBSTEP_MS, left);
    s = substep(s, cfg, dt);
    left -= dt;
  }
  return s;
}

export interface KitingResult {
  hits: number;
  kills: number;
  damageTaken: number;
  misclicks: number;
}

export function kitingResult(state: KitingState): KitingResult {
  return { hits: state.hits, kills: state.kills, damageTaken: state.damageTaken, misclicks: state.misclicks };
}
