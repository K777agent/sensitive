// 점수와 추천 (SPEC 5.3 순서, 5.4 점수). 계수는 해 보고 조정한다.

import type { AimResult } from "./aim";
import type { KitingResult } from "./kiting";
import type { Pick } from "../psa";
import { nextRandom, roundSeed } from "./rng";

export type DrillKind = "kiting" | "aim";
export type DrillChoice = "kiting" | "aim" | "both";

export function kitingScore(r: KitingResult): number {
  return r.hits * 10 - r.damageTaken - r.misclicks * 2;
}

export function aimScore(r: AimResult): number {
  return r.hits * 10 * r.accuracy - r.avgReactionSec * 5;
}

export interface CandidateResult {
  kiting?: KitingResult;
  aim?: AimResult;
}

/** 한 후보(low 또는 high)의 라운드 점수: 한 드릴 점수, 둘 다 하면 합 */
export function candidateScore(r: CandidateResult): number {
  return (r.kiting ? kitingScore(r.kiting) : 0) + (r.aim ? aimScore(r.aim) : 0);
}

/** 점수가 높은 쪽 추천. 같으면 null (사용자가 느낌으로 고름) */
export function recommend(low: CandidateResult, high: CandidateResult): Pick | null {
  const a = candidateScore(low);
  const b = candidateScore(high);
  return a === b ? null : a > b ? "low" : "high";
}

/** 라운드에서 할 드릴 목록 */
export function drillsFor(choice: DrillChoice): DrillKind[] {
  return choice === "both" ? ["kiting", "aim"] : [choice];
}

/** 라운드에서 low/high 를 해 볼 순서 (순서 효과를 줄이려 무작위, 시드로 재현 가능) */
export function candidateOrder(sessionSeed: number, round: number): [Pick, Pick] {
  const [r] = nextRandom(roundSeed(sessionSeed, round) ^ 0x5bd1e995);
  return r < 0.5 ? ["low", "high"] : ["high", "low"];
}
