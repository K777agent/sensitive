// 시드 난수 (mulberry32). 상태를 숫자 하나로 들고 다녀 순수 함수로 쓸 수 있다.

export type RngState = number;

/** [0, 1) 난수와 다음 상태 */
export function nextRandom(state: RngState): [number, RngState] {
  const next = (state + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

/** [min, max) 실수 */
export function nextRange(state: RngState, min: number, max: number): [number, RngState] {
  const [r, s] = nextRandom(state);
  return [min + r * (max - min), s];
}

/** 세션 시드와 라운드 번호로 라운드 시드를 만든다 (low/high 가 같은 과제를 받도록) */
export function roundSeed(sessionSeed: number, round: number): RngState {
  return (Math.imul(sessionSeed ^ 0x9e3779b9, 31) + round * 0x85ebca6b) | 0;
}
