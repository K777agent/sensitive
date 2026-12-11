// AOS 라운드 진행기 (SPEC 5.3, 5.4, 9장 5b). 순수 함수.
// 한 라운드 = 후보 순서대로 (low/high) × 드릴 종류 만큼 과제를 차례로 하고, 끝나면 점수 비교·추천.

import type { Pick } from "../psa";
import type { AimResult } from "./aim";
import type { KitingResult } from "./kiting";
import { candidateOrder, candidateScore, drillsFor, recommend, type CandidateResult, type DrillChoice, type DrillKind } from "./score";

export interface RoundTask {
  candidate: Pick;
  drill: DrillKind;
}

export interface RoundState {
  tasks: RoundTask[];
  /** 끝낸 과제 수 */
  done: number;
  low: CandidateResult;
  high: CandidateResult;
}

export type DrillOutcomeResult = { kind: "aim"; aim: AimResult } | { kind: "kiting"; kiting: KitingResult };

export function createRound(sessionSeed: number, round: number, choice: DrillChoice): RoundState {
  const drills = drillsFor(choice);
  const tasks = candidateOrder(sessionSeed, round).flatMap((candidate) =>
    drills.map((drill) => ({ candidate, drill })),
  );
  return { tasks, done: 0, low: {}, high: {} };
}

export function currentTask(r: RoundState): RoundTask | null {
  return r.tasks[r.done] ?? null;
}

export function roundComplete(r: RoundState): boolean {
  return r.done >= r.tasks.length;
}

export function recordResult(r: RoundState, result: DrillOutcomeResult): RoundState {
  const task = currentTask(r);
  if (!task) throw new Error("이미 끝난 라운드입니다");
  if (task.drill !== result.kind) throw new Error(`지금 과제는 ${task.drill} 입니다 (받은 결과: ${result.kind})`);
  const add: CandidateResult = result.kind === "aim" ? { aim: result.aim } : { kiting: result.kiting };
  return { ...r, done: r.done + 1, [task.candidate]: { ...r[task.candidate], ...add } };
}

export function roundScores(r: RoundState): { low: number; high: number } {
  return { low: candidateScore(r.low), high: candidateScore(r.high) };
}

/** 라운드가 끝났을 때만 추천 (점수 같으면 null) */
export function roundRecommendation(r: RoundState): Pick | null {
  return roundComplete(r) ? recommend(r.low, r.high) : null;
}
