// 진행 중 세션 저장 (SPEC 7.4). 버전이 다르거나 깨진 값이면 버리고 null.

import type { AosGameId, FpsGameId } from "@/core/games";
import type { PsaState } from "@/core/psa";
import type { DrillChoice } from "@/core/drill/score";

export const STORAGE_KEY = "sensitive.session";
export const STORAGE_VERSION = 2;

export interface FpsSetup {
  genre: "fps";
  gameId: FpsGameId;
  dpi: number;
  multiplier?: number;
}

export interface AosSetup {
  genre: "aos";
  gameId: AosGameId;
  /** 실제 DPI (= PSA base) */
  actualDpi: number;
  drills: DrillChoice;
  durationMs: number;
  /** 시작할 때 읽은 화면 가로 실제 픽셀 (screen.width × devicePixelRatio) */
  screenWidthPx: number;
  /** Windows 포인터 속도 칸 (1~11) */
  pointerSpeed: number;
  /** 마우스패드 가로 폭(cm), 선택 */
  padWidthCm?: number;
  /** 라운드별 드릴 과제·순서를 정하는 시드 */
  seed: number;
}

export type SessionSetup = FpsSetup | AosSetup;

export interface SavedSession {
  version: typeof STORAGE_VERSION;
  setup: SessionSetup;
  psa: PsaState;
}

/** localStorage 와 같은 모양 (테스트에서 가짜를 넣을 수 있게) */
export type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function isPsaState(v: unknown): v is PsaState {
  if (!v || typeof v !== "object") return false;
  const p = v as Record<string, unknown>;
  return (
    ["base", "step", "spread", "rounds", "low", "high"].every((k) => isNum(p[k])) &&
    Array.isArray(p.history) &&
    p.history.every(
      (h) => h && isNum(h.low) && isNum(h.high) && (h.pick === "low" || h.pick === "high"),
    )
  );
}

function isSetup(v: unknown): v is SessionSetup {
  if (!v || typeof v !== "object") return false;
  const s = v as Record<string, unknown>;
  if (s.genre === "fps") return typeof s.gameId === "string" && isNum(s.dpi);
  if (s.genre === "aos") {
    return (
      typeof s.gameId === "string" &&
      ["actualDpi", "durationMs", "screenWidthPx", "pointerSpeed", "seed"].every((k) => isNum(s[k])) &&
      ["kiting", "aim", "both"].includes(s.drills as string) &&
      (s.padWidthCm === undefined || isNum(s.padWidthCm))
    );
  }
  return false;
}

export function loadSession(store: KeyValueStore, key = STORAGE_KEY): SavedSession | null {
  let raw: string | null;
  try {
    raw = store.getItem(key);
  } catch {
    return null;
  }
  if (raw === null) return null;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    if (v?.version !== STORAGE_VERSION || !isSetup(v.setup) || !isPsaState(v.psa)) return null;
    return v as unknown as SavedSession;
  } catch {
    return null;
  }
}

export function saveSession(store: KeyValueStore, setup: SessionSetup, psa: PsaState, key = STORAGE_KEY): void {
  const value: SavedSession = { version: STORAGE_VERSION, setup, psa };
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // 저장 공간 부족·사생활 보호 모드: 복구 기능만 포기하고 계속 진행
  }
}

export function clearSession(store: KeyValueStore, key = STORAGE_KEY): void {
  try {
    store.removeItem(key);
  } catch {
    // 무시
  }
}
