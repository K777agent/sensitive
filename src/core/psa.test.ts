import { test } from "vitest";
import assert from "node:assert/strict";
import { choose, createSession, currentPair, isDone, result, snap, undo, type Pick } from "./psa";
import { ValidationError } from "./validate";

function run(picks: Pick[], input: Parameters<typeof createSession>[0]) {
  let s = createSession(input);
  const pairs = [currentPair(s)];
  for (const p of picks) {
    s = choose(s, p);
    pairs.push(currentPair(s));
  }
  return { s, pairs };
}

test("snap: step 단위, 부동소수점 오차 없음", () => {
  assert.equal(snap(0.1 + 0.2, 0.001), 0.3);
  assert.equal(snap(1025, 10), 1030);
  assert.equal(snap(922.5, 10), 920);
  assert.equal(snap(1.23456, 0.01), 1.23);
});

test("3.3 예시 (base 2.0)", () => {
  const { pairs } = run(["low", "high"], { base: 2, step: 0.001 });
  assert.deepEqual(pairs, [
    { low: 1, high: 3 },
    { low: 1, high: 2 },
    { low: 1.5, high: 2 },
  ]);
});

test("5.1a 예시 (실제 DPI 820, step 10)", () => {
  const { pairs } = run(["high", "low", "high"], { base: 820, step: 10 });
  assert.deepEqual(pairs, [
    { low: 410, high: 1230 },
    { low: 820, high: 1230 },
    { low: 820, high: 1030 },
    { low: 920, high: 1030 },
  ]);
});

test("n 라운드 후 폭 = 2·spread·base / 2ⁿ, rounds 후 종료", () => {
  const { s } = run(["low", "high", "low", "high", "low", "high", "low"], { base: 3, step: 1e-9 });
  assert.ok(Math.abs(s.high - s.low - (2 * 0.5 * 3) / 2 ** 7) < 1e-12);
  assert.equal(isDone(s), true);
  assert.throws(() => choose(s, "low"));
});

test("step 에 맞춘 low/high 가 같아지면 조기 종료", () => {
  // 정수만 입력되는 게임: base 4, 폭 4 → 2,1,0.5... 라운드 3 뒤 snap 이 같아짐
  let s = createSession({ base: 4, step: 1 });
  let n = 0;
  while (!isDone(s)) {
    s = choose(s, "low");
    n++;
  }
  assert.ok(n < 7, `조기 종료되어야 함 (라운드 ${n})`);
  const { low, high } = currentPair(s);
  assert.equal(low, high);
});

test("undo 는 직전 상태로 되돌린다", () => {
  const s0 = createSession({ base: 800, step: 50 });
  const s1 = choose(s0, "high");
  const s2 = choose(s1, "low");
  assert.deepEqual(undo(s2), s1);
  assert.deepEqual(undo(undo(s2)), s0);
  assert.throws(() => undo(s0));
});

test("result: 현재 구간 중간값을 step 에 맞춤", () => {
  const { s } = run(["high"], { base: 820, step: 10 });
  assert.equal(result(s), 1030); // (820 + 1230) / 2 = 1025 → 1030
});

test("잘못된 입력은 ValidationError", () => {
  assert.throws(() => createSession({ base: 0, step: 1 }), ValidationError);
  assert.throws(() => createSession({ base: 1, step: 0 }), ValidationError);
  assert.throws(() => createSession({ base: 1, step: 1, spread: 1 }), ValidationError);
  assert.throws(() => createSession({ base: 1, step: 1, rounds: 0 }), ValidationError);
  assert.throws(() => createSession({ base: 1, step: 1, rounds: 2.5 }), ValidationError);
});

test("min: low 를 min(step 단위로 올림) 이상으로, 너무 크면 오류", () => {
  assert.deepEqual(currentPair(createSession({ base: 800, step: 50, min: 512 })), { low: 550, high: 1200 });
  assert.deepEqual(currentPair(createSession({ base: 800, step: 50, min: 100 })), { low: 400, high: 1200 });
  assert.deepEqual(currentPair(createSession({ base: 800, step: 50, min: 550 })), { low: 550, high: 1200 });
  assert.throws(() => createSession({ base: 800, step: 50, min: 1200 }), ValidationError);
  assert.throws(() => createSession({ base: 800, step: 50, min: -1 }), ValidationError);
});
