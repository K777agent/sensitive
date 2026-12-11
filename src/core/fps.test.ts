import { test } from "vitest";
import assert from "node:assert/strict";
import { cmPer360, convertSens, sensForCm360 } from "./fps";
import { cmPerScreenWidth, defaultDpiStep } from "./aos";
import { ValidationError } from "./validate";

const close = (a: number, b: number, eps = 1e-3) =>
  assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test("4.2 검산: CS2 2.0 @800 → 25.98 cm/360", () => {
  close(cmPer360({ gameId: "cs2", sens: 2, dpi: 800 }), 25.977, 1e-2);
});

test("4.2 검산: CS2 2.0 → Valorant 0.6286, Overwatch 2 6.667", () => {
  const from = { gameId: "cs2", sens: 2, dpi: 800 };
  close(convertSens(from, { gameId: "valorant" }), 0.62857);
  close(convertSens(from, { gameId: "overwatch2" }), 6.6667);
});

test("변환 후 cm/360 이 같다 (DPI 변경 포함)", () => {
  const from = { gameId: "apex", sens: 1.7, dpi: 1600 };
  const sens = convertSens(from, { gameId: "cod", dpi: 400 });
  close(cmPer360({ gameId: "cod", sens, dpi: 400 }), cmPer360(from));
});

test("R6: 기본 배율이면 CS2 × 약 3.84, 배율 2배면 감도 절반", () => {
  const from = { gameId: "cs2", sens: 1, dpi: 800 };
  close(convertSens(from, { gameId: "r6siege" }), 3.8397);
  close(convertSens(from, { gameId: "r6siege", multiplier: 0.04 }), 3.8397 / 2);
});

test("cm/360 → 감도 왕복", () => {
  const sens = sensForCm360("valorant", 30, 800);
  close(cmPer360({ gameId: "valorant", sens, dpi: 800 }), 30);
});

test("잘못된 입력은 ValidationError", () => {
  assert.throws(() => cmPer360({ gameId: "cs2", sens: 0, dpi: 800 }), ValidationError);
  assert.throws(() => cmPer360({ gameId: "cs2", sens: 1, dpi: -1 }), ValidationError);
  assert.throws(() => cmPer360({ gameId: "nope", sens: 1, dpi: 800 }), ValidationError);
  // AOS 게임은 FPS 변환 대상이 아니다
  assert.throws(() => convertSens({ gameId: "cs2", sens: 1, dpi: 800 }, { gameId: "lol" }), ValidationError);
});

test("AOS: DPI step 기본값과 cm/화면폭", () => {
  assert.equal(defaultDpiStep(800), 50);
  assert.equal(defaultDpiStep(820), 10);
  close(cmPerScreenWidth(1920, 800), 6.096);
  assert.throws(() => cmPerScreenWidth(0, 800), ValidationError);
});

test("AOS: 포인터 속도 배율, 패드 폭 → 최소 DPI, 배율 반영 cm/화면폭", async () => {
  const { pointerSpeedMultiplier, minDpiForPad } = await import("./aos");
  assert.equal(pointerSpeedMultiplier(6), 1);
  assert.equal(pointerSpeedMultiplier(1), 1 / 32);
  assert.equal(pointerSpeedMultiplier(11), 3.5);
  assert.throws(() => pointerSpeedMultiplier(0), ValidationError);
  assert.throws(() => pointerSpeedMultiplier(6.5), ValidationError);
  close(minDpiForPad(1920, 40), 121.92); // SPEC 5.1b 예시
  close(minDpiForPad(1920, 40, 2), 60.96);
  close(cmPerScreenWidth(1920, 800, 2), 3.048);
  // 최소 DPI 에서는 화면 끝까지 = 패드 폭
  close(cmPerScreenWidth(1920, minDpiForPad(1920, 25, 1.5), 1.5), 25);
});
