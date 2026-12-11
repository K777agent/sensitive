// 가상 커서 (SPEC 5.2).

export type CursorMode = "raw" | "manual";

export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  width: number;
  height: number;
}

/**
 * 마우스 이동량에 곱할 배율.
 * raw: Pointer Lock unadjustedMovement 사용 → 후보 DPI × 포인터 속도 배율 / 실제 DPI 로 흉내.
 *      (raw 입력에는 OS 포인터 속도가 안 들어가므로 게임에서처럼 직접 곱한다)
 * manual: 사용자가 마우스 DPI 를 직접 후보값으로 바꿈, 브라우저가 이미 포인터 속도 적용 → 1.
 */
export function cursorScale(candidateDpi: number, actualDpi: number, mode: CursorMode, osMultiplier = 1): number {
  return mode === "raw" ? (candidateDpi * osMultiplier) / actualDpi : 1;
}

/** 이동량을 반영하고 영역 안으로 제한한 새 위치 (실수 좌표 유지) */
export function moveCursor(pos: Point, dx: number, dy: number, scale: number, bounds: Bounds): Point {
  return {
    x: clamp(pos.x + dx * scale, 0, bounds.width),
    y: clamp(pos.y + dy * scale, 0, bounds.height),
  };
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
