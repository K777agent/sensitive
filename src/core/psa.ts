// PSA 이진 탐색 (SPEC 3장). 불변 상태 + 리듀서 형태.

import { assertValid, checkPositive, type FieldError } from "./validate";

export const DEFAULT_SPREAD = 0.5;
export const DEFAULT_ROUNDS = 7;

export type Pick = "low" | "high";

export interface PsaInput {
  base: number;
  step: number;
  spread?: number;
  rounds?: number;
  /** 탐색 하한 (예: 마우스패드 폭에서 구한 최소 DPI) */
  min?: number;
}

export interface PsaHistoryEntry {
  low: number;
  high: number;
  pick: Pick;
}

export interface PsaState {
  base: number;
  step: number;
  spread: number;
  rounds: number;
  /** 내부 값 (반올림 안 함) */
  low: number;
  high: number;
  history: PsaHistoryEntry[];
}

function decimalsOf(step: number): number {
  const s = String(step);
  if (s.includes("e-")) return Number(s.split("e-")[1]);
  const dot = s.indexOf(".");
  return dot === -1 ? 0 : s.length - dot - 1;
}

/** 실제로 설정할 수 있는 값으로 맞춘다: round(x / step) × step */
export function snap(x: number, step: number): number {
  return Number((Math.round(x / step) * step).toFixed(decimalsOf(step)));
}

export function validatePsaInput(input: PsaInput): FieldError[] {
  const errors = [...checkPositive("base", input.base), ...checkPositive("step", input.step)];
  const spread = input.spread ?? DEFAULT_SPREAD;
  if (!(spread > 0 && spread < 1)) errors.push({ field: "spread", message: "0과 1 사이여야 합니다" });
  const rounds = input.rounds ?? DEFAULT_ROUNDS;
  if (!(Number.isInteger(rounds) && rounds >= 1)) {
    errors.push({ field: "rounds", message: "1 이상의 정수여야 합니다" });
  }
  if (input.min !== undefined) {
    if (!(Number.isFinite(input.min) && input.min >= 0)) {
      errors.push({ field: "min", message: "0 이상의 숫자여야 합니다" });
    } else if (errors.length === 0 && minLow(input.min, input.step) >= input.base * (1 + spread)) {
      errors.push({ field: "min", message: "최소값이 시작 범위의 최댓값 이상입니다" });
    }
  }
  return errors;
}

/** min 을 step 단위로 올린 값 (snap 해도 min 아래로 내려가지 않도록) */
function minLow(min: number, step: number): number {
  return snap(Math.ceil(min / step - 1e-9) * step, step);
}

export function createSession(input: PsaInput): PsaState {
  assertValid(validatePsaInput(input));
  const spread = input.spread ?? DEFAULT_SPREAD;
  return {
    base: input.base,
    step: input.step,
    spread,
    rounds: input.rounds ?? DEFAULT_ROUNDS,
    low: Math.max(input.base * (1 - spread), input.min === undefined ? 0 : minLow(input.min, input.step)),
    high: input.base * (1 + spread),
    history: [],
  };
}

/** 이번에 테스트할 (low, high) — step 에 맞춘 값 */
export function currentPair(state: PsaState): { low: number; high: number } {
  return { low: snap(state.low, state.step), high: snap(state.high, state.step) };
}

export function roundsDone(state: PsaState): number {
  return state.history.length;
}

export function isDone(state: PsaState): boolean {
  const { low, high } = currentPair(state);
  return state.history.length >= state.rounds || low === high;
}

export function choose(state: PsaState, pick: Pick): PsaState {
  if (isDone(state)) throw new Error("이미 종료된 세션입니다");
  if (pick !== "low" && pick !== "high") throw new Error("pick 은 'low' 또는 'high' 여야 합니다");
  const mid = (state.low + state.high) / 2;
  return {
    ...state,
    low: pick === "high" ? mid : state.low,
    high: pick === "low" ? mid : state.high,
    history: [...state.history, { low: state.low, high: state.high, pick }],
  };
}

export function undo(state: PsaState): PsaState {
  const last = state.history.at(-1);
  if (!last) throw new Error("취소할 선택이 없습니다");
  return { ...state, low: last.low, high: last.high, history: state.history.slice(0, -1) };
}

/** 현재 추정치 (종료 후에는 최종 결과) — step 에 맞춘 값 */
export function result(state: PsaState): number {
  return snap((state.low + state.high) / 2, state.step);
}
