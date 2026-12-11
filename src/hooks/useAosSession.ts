"use client";

// AOS 자동 진행 (SPEC 5장, 9장 5b).
// 실제 DPI 등 시작 설정만 받으면, 라운드마다 해야 할 드릴(후보 DPI·드릴 종류·시드)을 차례로 내주고,
// 결과를 받아 점수 비교·추천까지 해 준다. 사용자는 라운드 끝에 low/high 만 고른다.

import { useCallback, useState } from "react";
import { usePsaSession, newSeed } from "./usePsaSession";
import { cmPerScreenWidth, defaultDpiStep, minDpiForPad, pointerSpeedMultiplier, DEFAULT_POINTER_SPEED } from "@/core/aos";
import { DEFAULT_ROUNDS, type Pick } from "@/core/psa";
import { roundSeed } from "@/core/drill/rng";
import type { DrillChoice, DrillKind } from "@/core/drill/score";
import {
  createRound, currentTask, recordResult, roundComplete, roundRecommendation, roundScores,
  type DrillOutcomeResult, type RoundState,
} from "@/core/drill/round";
import { assertValid, checkPositive } from "@/core/validate";
import type { AosGameId } from "@/core/games";
import type { AosSetup } from "@/storage/session";

export const AOS_STORAGE_KEY = "sensitive.session.aos";

export interface AosStartInput {
  gameId: AosGameId;
  actualDpi: number;
  /** 생략하면 defaultDpiStep(actualDpi) */
  step?: number;
  /** Windows 포인터 속도 칸 1~11, 생략하면 6 */
  pointerSpeed?: number;
  /** 생략하면 둘 다 */
  drills?: DrillChoice;
  /** 생략하면 30초 */
  durationMs?: number;
  padWidthCm?: number;
  /** 화면 가로 실제 픽셀. 생략하면 screen.width × devicePixelRatio */
  screenWidthPx?: number;
  rounds?: number;
}

/** 지금 해야 할 드릴 하나 */
export interface AosTask {
  /** 라운드 안에서 몇 번째 과제인지 (0부터), 화면 키로 쓰기 좋음 */
  index: number;
  total: number;
  candidate: Pick;
  candidateDpi: number;
  drill: DrillKind;
  /** 같은 라운드의 low/high 는 같은 시드 → 같은 과제 */
  seed: number;
  durationMs: number;
  actualDpi: number;
  /** cursorScale 에 넘길 포인터 속도 배율 */
  osMultiplier: number;
}

export function useAosSession(storageKey: string = AOS_STORAGE_KEY) {
  const s = usePsaSession(storageKey);
  const setup = s.setup?.genre === "aos" ? s.setup : null;
  const { start: psaStart, choose: psaChoose, undo: psaUndo, reset: psaReset } = s;

  // 라운드 진행 상태는 저장하지 않는다 (새로고침하면 그 라운드를 처음부터, SPEC 7.4)
  const [saved, setSaved] = useState<{ key: string; round: RoundState } | null>(null);
  const key = setup && s.status === "running" ? `${setup.seed}:${s.round}` : null;
  const round: RoundState | null =
    setup && key ? (saved?.key === key ? saved.round : createRound(setup.seed, s.round, setup.drills)) : null;

  const osMultiplier = setup ? pointerSpeedMultiplier(setup.pointerSpeed) : 1;
  const t = round ? currentTask(round) : null;
  const task: AosTask | null =
    setup && round && t && s.pair
      ? {
          index: round.done,
          total: round.tasks.length,
          candidate: t.candidate,
          candidateDpi: s.pair[t.candidate],
          drill: t.drill,
          seed: roundSeed(setup.seed, s.round),
          durationMs: setup.durationMs,
          actualDpi: setup.actualDpi,
          osMultiplier,
        }
      : null;

  /** 지금 과제의 드릴 결과를 넘긴다 */
  const submit = useCallback(
    (result: DrillOutcomeResult) => {
      if (!round || !key) return;
      setSaved({ key, round: recordResult(round, result) });
    },
    [round, key],
  );

  /** 잘못된 입력이면 ValidationError */
  const start = useCallback(
    (input: AosStartInput) => {
      const screenWidthPx = input.screenWidthPx ?? Math.round(window.screen.width * (window.devicePixelRatio || 1));
      const pointerSpeed = input.pointerSpeed ?? DEFAULT_POINTER_SPEED;
      const mult = pointerSpeedMultiplier(pointerSpeed);
      assertValid([
        ...checkPositive("actualDpi", input.actualDpi),
        ...(input.padWidthCm === undefined ? [] : checkPositive("padWidthCm", input.padWidthCm)),
      ]);
      const setupValue: AosSetup = {
        genre: "aos",
        gameId: input.gameId,
        actualDpi: input.actualDpi,
        drills: input.drills ?? "both",
        durationMs: input.durationMs ?? 30_000,
        screenWidthPx,
        pointerSpeed,
        padWidthCm: input.padWidthCm,
        seed: newSeed(),
      };
      setSaved(null);
      psaStart(setupValue, {
        base: input.actualDpi,
        step: input.step ?? defaultDpiStep(input.actualDpi),
        rounds: input.rounds ?? DEFAULT_ROUNDS,
        min: input.padWidthCm === undefined ? undefined : minDpiForPad(screenWidthPx, input.padWidthCm, mult),
      });
    },
    [psaStart],
  );

  const choose = useCallback((pick: Pick) => psaChoose(pick), [psaChoose]);
  const undo = useCallback(() => {
    setSaved(null);
    psaUndo();
  }, [psaUndo]);
  /** 이번 라운드를 처음부터 다시 */
  const retryRound = useCallback(() => setSaved(null), []);
  const reset = useCallback(() => {
    setSaved(null);
    psaReset();
  }, [psaReset]);

  const complete = !!round && roundComplete(round);
  const resultDpi = s.status === "done" ? s.estimate : null;

  return {
    status: s.status,
    setup,
    pair: s.pair,
    round: s.round,
    rounds: s.rounds,
    estimate: s.estimate,
    history: s.history,
    canUndo: s.canUndo,
    /** 지금 해야 할 드릴, 라운드가 끝났거나 세션이 아니면 null */
    task,
    /** 라운드의 모든 드릴이 끝남 → scores·recommendation 을 보여주고 choose 를 받는다 */
    roundComplete: complete,
    scores: round ? roundScores(round) : null,
    lowResult: round?.low ?? null,
    highResult: round?.high ?? null,
    recommendation: round ? roundRecommendation(round) : null,
    /** 완료 후: 결과 DPI, 실제 DPI 대비 변화, cm/화면폭 */
    result:
      setup && resultDpi !== null
        ? {
            dpi: resultDpi,
            change: resultDpi - setup.actualDpi,
            cmPerScreenWidth: cmPerScreenWidth(setup.screenWidthPx, resultDpi, osMultiplier),
          }
        : null,
    start,
    submit,
    choose,
    undo,
    retryRound,
    reset,
  };
}
