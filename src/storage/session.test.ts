import { test } from "vitest";
import assert from "node:assert/strict";
import { clearSession, loadSession, saveSession, STORAGE_KEY, type KeyValueStore, type SessionSetup } from "./session";
import { choose, createSession } from "../core/psa";

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const aosSetup: SessionSetup = {
  genre: "aos", gameId: "lol", actualDpi: 820, drills: "both",
  durationMs: 30_000, screenWidthPx: 1920, pointerSpeed: 6, padWidthCm: 40, seed: 12345,
};

test("저장 → 불러오기 왕복이 같다", () => {
  const store = memoryStore();
  const psa = choose(createSession({ base: 820, step: 10 }), "high");
  saveSession(store, aosSetup, psa);
  assert.deepEqual(loadSession(store), { version: 2, setup: aosSetup, psa });
  const fps: SessionSetup = { genre: "fps", gameId: "r6siege", dpi: 800, multiplier: 0.02 };
  saveSession(store, fps, psa);
  assert.deepEqual(loadSession(store)?.setup, fps);
});

test("없음·깨진 JSON·버전 불일치·모양이 다르면 null", () => {
  const store = memoryStore();
  assert.equal(loadSession(store), null);
  store.data.set(STORAGE_KEY, "{not json");
  assert.equal(loadSession(store), null);
  const psa = createSession({ base: 800, step: 50 });
  store.data.set(STORAGE_KEY, JSON.stringify({ version: 999, setup: aosSetup, psa }));
  assert.equal(loadSession(store), null);
  store.data.set(STORAGE_KEY, JSON.stringify({ version: 2, setup: aosSetup, psa: { ...psa, low: "x" } }));
  assert.equal(loadSession(store), null);
  // 버전 1(cursorMode 를 들고 있던 옛 형식)은 버린다
  store.data.set(STORAGE_KEY, JSON.stringify({ version: 1, setup: aosSetup, psa }));
  assert.equal(loadSession(store), null);
  store.data.set(STORAGE_KEY, "null");
  assert.equal(loadSession(store), null);
});

test("clear 후에는 null, 저장소 오류는 삼킨다", () => {
  const store = memoryStore();
  saveSession(store, aosSetup, createSession({ base: 800, step: 50 }));
  clearSession(store);
  assert.equal(loadSession(store), null);
  const broken: KeyValueStore = {
    getItem: () => { throw new Error("denied"); },
    setItem: () => { throw new Error("quota"); },
    removeItem: () => { throw new Error("denied"); },
  };
  assert.equal(loadSession(broken), null);
  assert.doesNotThrow(() => saveSession(broken, aosSetup, createSession({ base: 1, step: 1 })));
  assert.doesNotThrow(() => clearSession(broken));
});
