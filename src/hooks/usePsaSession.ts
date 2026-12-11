"use client";

// PSA 세션 상태 + localStorage 복구 (SPEC 7.2, 7.4).
// 화면은 이 훅이 주는 값과 함수만 쓴다.

import { useCallback, useEffect, useReducer } from "react";
import * as psa from "@/core/psa";
import { clearSession, loadSession, saveSession, STORAGE_KEY, type SessionSetup } from "@/storage/session";

export type PsaStatus = "loading" | "idle" | "running" | "done";

interface State {
  loaded: boolean;
  setup: SessionSetup | null;
  psa: psa.PsaState | null;
}

type Action =
  | { type: "restore"; setup: SessionSetup | null; psa: psa.PsaState | null }
  | { type: "start"; setup: SessionSetup; psa: psa.PsaState }
  | { type: "choose"; pick: psa.Pick }
  | { type: "undo" }
  | { type: "reset" };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "restore":
      return { loaded: true, setup: action.setup, psa: action.psa };
    case "start":
      return { ...state, setup: action.setup, psa: action.psa };
    case "choose":
      return state.psa && !psa.isDone(state.psa) ? { ...state, psa: psa.choose(state.psa, action.pick) } : state;
    case "undo":
      return state.psa && state.psa.history.length > 0 ? { ...state, psa: psa.undo(state.psa) } : state;
    case "reset":
      return { ...state, setup: null, psa: null };
  }
}

/** AOS 세션 시드용 */
export function newSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] | 0;
}

/** storageKey: 저장 위치. 한 페이지에 세션이 둘 이상이면 서로 다른 키를 준다 */
export function usePsaSession(storageKey: string = STORAGE_KEY) {
  const [state, dispatch] = useReducer(reducer, { loaded: false, setup: null, psa: null });

  // 정적 HTML 에는 localStorage 가 없으므로 첫 렌더 후에 불러온다
  useEffect(() => {
    const saved = loadSession(window.localStorage, storageKey);
    dispatch({ type: "restore", setup: saved?.setup ?? null, psa: saved?.psa ?? null });
  }, [storageKey]);

  useEffect(() => {
    if (!state.loaded) return;
    if (state.setup && state.psa) saveSession(window.localStorage, state.setup, state.psa, storageKey);
    else clearSession(window.localStorage, storageKey);
  }, [state, storageKey]);

  /** 입력이 잘못되면 ValidationError 를 던진다 (errors 로 필드별 메시지) */
  const start = useCallback((setup: SessionSetup, input: psa.PsaInput) => {
    dispatch({ type: "start", setup, psa: psa.createSession(input) });
  }, []);
  const choose = useCallback((pick: psa.Pick) => dispatch({ type: "choose", pick }), []);
  const undo = useCallback(() => dispatch({ type: "undo" }), []);
  const reset = useCallback(() => dispatch({ type: "reset" }), []);

  const s = state.psa;
  const status: PsaStatus = !state.loaded ? "loading" : !s ? "idle" : psa.isDone(s) ? "done" : "running";

  return {
    status,
    setup: state.setup,
    /** 이번 라운드에 테스트할 값 (step 에 맞춤) */
    pair: s ? psa.currentPair(s) : null,
    /** 끝낸 라운드 수 / 최대 라운드 수 */
    round: s ? psa.roundsDone(s) : 0,
    rounds: s?.rounds ?? 0,
    /** 현재 추정치, done 이면 최종 결과 */
    estimate: s ? psa.result(s) : null,
    canUndo: !!s && s.history.length > 0,
    history: s?.history ?? [],
    start,
    choose,
    undo,
    reset,
  };
}
