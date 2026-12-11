import { test } from "vitest";
import assert from "node:assert/strict";
import { nextRandom, roundSeed } from "./rng";
import { cursorScale, moveCursor } from "./cursor";
import { aimClick, aimFinished, aimResult, aimTick, createAim, DEFAULT_AIM_CONFIG, targetRadius, type AimConfig } from "./aim";
import {
  createKiting, DEFAULT_KITING_CONFIG, kitingAttack, kitingFinished, kitingMove, kitingTick, type KitingConfig,
} from "./kiting";
import { aimScore, candidateOrder, kitingScore, recommend } from "./score";

const aimCfg: AimConfig = { ...DEFAULT_AIM_CONFIG, width: 1280, height: 720 };
const kitCfg: KitingConfig = { ...DEFAULT_KITING_CONFIG, width: 1280, height: 720 };

test("rng: 같은 시드 → 같은 수열, [0,1) 범위", () => {
  let a = 42, b = 42;
  for (let i = 0; i < 100; i++) {
    let x: number, y: number;
    [x, a] = nextRandom(a);
    [y, b] = nextRandom(b);
    assert.equal(x, y);
    assert.ok(x >= 0 && x < 1);
  }
  assert.notEqual(roundSeed(1, 0), roundSeed(1, 1));
});

test("가상 커서: raw 는 후보/실제 DPI 배율, manual 은 1, 영역 안으로 제한", () => {
  assert.equal(cursorScale(1230, 820, "raw"), 1.5);
  assert.equal(cursorScale(1230, 820, "manual"), 1);
  assert.deepEqual(moveCursor({ x: 10, y: 10 }, 3, -1, 0.5, { width: 100, height: 100 }), { x: 11.5, y: 9.5 });
  assert.deepEqual(moveCursor({ x: 90, y: 5 }, 50, -50, 1, { width: 100, height: 100 }), { x: 100, y: 0 });
});

test("에임: 같은 시드 → 같은 표적", () => {
  const a = aimTick(createAim(7), aimCfg, 5000);
  const b = aimTick(createAim(7), aimCfg, 5000);
  assert.deepEqual(a.targets, b.targets);
  assert.notDeepEqual(aimTick(createAim(8), aimCfg, 5000).targets, a.targets);
});

test("에임: 표적 클릭 → 적중·반응시간, 빈 곳 클릭 → 빗나감, 수명 지나면 만료", () => {
  let s = aimTick(createAim(1), aimCfg, 100); // t=0 표적 1개 생성, t=100
  const t = s.targets[0];
  // 크기: 화면 높이 비율 안, 나타난 순간 최대에서 일정하게 줄어 수명(2초) 끝에 0
  assert.ok(t.maxRadius >= 0.025 * 720 && t.maxRadius <= 0.045 * 720);
  assert.equal(targetRadius(t, 0, aimCfg), t.maxRadius);
  assert.ok(Math.abs(targetRadius(t, 1000, aimCfg) - t.maxRadius / 2) < 1e-9);
  assert.equal(targetRadius(t, 2000, aimCfg), 0);
  s = aimClick(s, aimCfg, t);
  assert.equal(s.hits, 1);
  assert.equal(s.targets.length, 0);
  s = aimClick(s, aimCfg, { x: -100, y: -100 });
  assert.equal(s.misses, 1);
  s = aimTick(s, aimCfg, 2800); // t=2900: 800ms 에 생긴 표적은 2800ms 에 만료
  assert.ok(s.expired >= 1);
  const r = aimResult(s);
  assert.equal(r.avgReactionSec, 0.1);
  assert.equal(r.accuracy, 1 / (1 + 1 + s.expired));
});

test("에임: 제한 시간 후 종료, 입력 무시", () => {
  const s = aimTick(createAim(1), aimCfg, 40_000);
  assert.equal(s.timeMs, aimCfg.durationMs);
  assert.ok(aimFinished(s, aimCfg));
  assert.equal(aimClick(s, aimCfg, { x: 0, y: 0 }), s);
});

test("카이팅: 같은 시드 → 같은 적 배치, 적 수 = 설정값", () => {
  const a = createKiting(3, kitCfg);
  assert.deepEqual(a.enemies, createKiting(3, kitCfg).enemies);
  assert.equal(a.enemies.length, kitCfg.enemyCount);
});

test("카이팅: 사거리 밖 적 공격 → 다가가서 1회 공격, 쿨다운 적용", () => {
  const s0 = createKiting(3, kitCfg);
  const enemy = s0.enemies[0];
  let s = kitingAttack(s0, kitCfg, enemy);
  assert.equal(s.attackTargetId, enemy.id);
  for (let i = 0; i < 200 && s.hits === 0; i++) s = kitingTick(s, kitCfg, 16);
  assert.equal(s.hits, 1);
  assert.equal(s.attackTargetId, null);
  assert.ok(s.attackReadyAt > s.timeMs);
});

test("카이팅: 빈 곳 좌클릭은 잘못 누른 클릭, 우클릭은 이동", () => {
  let s = createKiting(3, kitCfg);
  s = kitingAttack(s, kitCfg, { x: -500, y: -500 });
  assert.equal(s.misclicks, 1);
  s = kitingMove(s, kitCfg, { x: s.player.x + 32, y: s.player.y });
  const startX = s.player.x;
  s = kitingTick(s, kitCfg, 50); // 320px/s × 0.05s = 16px
  assert.ok(Math.abs(s.player.x - startX - 16) < 1e-9);
});

test("카이팅: 가만히 있으면 적에게 맞는다, 시간 끝나면 종료", () => {
  let s = createKiting(3, kitCfg);
  s = kitingTick(s, kitCfg, 30_000);
  assert.ok(kitingFinished(s, kitCfg));
  assert.ok(s.damageTaken > 0);
});

test("적을 처치하면 새 적이 생겨 적 수 유지", () => {
  const cfg = { ...kitCfg, enemyHp: 1 };
  let s = createKiting(3, cfg);
  s = kitingAttack(s, cfg, s.enemies[0]);
  for (let i = 0; i < 200 && s.kills === 0; i++) s = kitingTick(s, cfg, 16);
  assert.equal(s.kills, 1);
  assert.equal(s.enemies.length, cfg.enemyCount);
});

test("점수 공식 (5.4)과 추천", () => {
  const k = { hits: 12, kills: 4, damageTaken: 30, misclicks: 5 };
  assert.equal(kitingScore(k), 12 * 10 - 30 - 10);
  const a = { hits: 20, misses: 2, expired: 3, accuracy: 0.8, avgReactionSec: 0.5 };
  assert.equal(aimScore(a), 20 * 10 * 0.8 - 2.5);
  assert.equal(recommend({ kiting: k }, { kiting: { ...k, hits: 13 } }), "high");
  assert.equal(recommend({ aim: a }, { aim: a }), null);
});

test("후보 순서: 시드로 재현, 두 순서가 모두 나온다", () => {
  assert.deepEqual(candidateOrder(5, 2), candidateOrder(5, 2));
  const orders = new Set(Array.from({ length: 20 }, (_, i) => candidateOrder(5, i)[0]));
  assert.equal(orders.size, 2);
});

test("가상 커서: raw 는 포인터 속도 배율도 곱한다", () => {
  assert.equal(cursorScale(800, 800, "raw", 2), 2);
  assert.equal(cursorScale(400, 800, "raw", 1.5), 0.75);
  assert.equal(cursorScale(400, 800, "manual", 1.5), 1);
});

test("라운드: 후보 순서 × 드릴 순서로 과제, 결과 기록 후 추천", async () => {
  const { createRound, currentTask, recordResult, roundComplete, roundRecommendation, roundScores } = await import("./round");
  let r = createRound(5, 0, "both");
  const [first, second] = candidateOrder(5, 0);
  assert.deepEqual(r.tasks, [
    { candidate: first, drill: "kiting" }, { candidate: first, drill: "aim" },
    { candidate: second, drill: "kiting" }, { candidate: second, drill: "aim" },
  ]);
  const aim = { hits: 10, misses: 0, expired: 0, accuracy: 1, avgReactionSec: 0.4 };
  const weak = { hits: 2, kills: 0, damageTaken: 50, misclicks: 3 };
  const strong = { hits: 12, kills: 3, damageTaken: 10, misclicks: 0 };
  // 과제 종류가 다르면 오류
  assert.throws(() => recordResult(r, { kind: "aim", aim }));
  r = recordResult(r, { kind: "kiting", kiting: first === "high" ? strong : weak });
  assert.equal(roundRecommendation(r), null); // 아직 안 끝남
  r = recordResult(r, { kind: "aim", aim });
  r = recordResult(r, { kind: "kiting", kiting: first === "high" ? weak : strong });
  assert.equal(currentTask(r)?.drill, "aim");
  r = recordResult(r, { kind: "aim", aim });
  assert.ok(roundComplete(r));
  assert.equal(currentTask(r), null);
  assert.equal(roundRecommendation(r), "high");
  assert.ok(roundScores(r).high > roundScores(r).low);
  assert.throws(() => recordResult(r, { kind: "aim", aim }));
  assert.deepEqual(createRound(5, 0, "aim").tasks.map((t) => t.drill), ["aim", "aim"]);
});

test("프레임 측정 (5.6): 주사율 추정, 끊긴 프레임, 통과 기준", async () => {
  const { summarizeFrames, recentFps } = await import("./frames");
  assert.equal(summarizeFrames([]), null);
  // 144Hz 로 1000 프레임, 끊김 없음
  const smooth = Array.from({ length: 1000 }, () => 1000 / 144);
  const a = summarizeFrames(smooth)!;
  assert.ok(Math.abs(a.refreshFps - 144) < 1e-6);
  assert.equal(a.dropped, 0);
  assert.ok(a.ok);
  // 1% 넘게 끊김 (20프레임이 2배 간격) → 실패
  const stutter = [...smooth.slice(0, 980), ...Array.from({ length: 20 }, () => 2000 / 144)];
  const b = summarizeFrames(stutter)!;
  assert.equal(b.dropped, 20);
  assert.ok(Math.abs(b.maxFrameMs - 2000 / 144) < 1e-9);
  assert.equal(b.ok, false);
  // 끊김 0.5% (5프레임) 이지만 1% low 는 주사율 → 통과
  const few = [...smooth.slice(0, 995), ...Array.from({ length: 5 }, () => 40)];
  assert.ok(summarizeFrames(few)!.ok);
  // 최근 1초 FPS
  assert.ok(Math.abs(recentFps(Array.from({ length: 300 }, () => 1000 / 60))! - 60) < 1e-6);
  assert.equal(recentFps([]), null);
});
