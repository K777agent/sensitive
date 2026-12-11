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
 * raw: Pointer Lock unadjustedMovement 사용 → 후보 DPI / 실제 DPI 로 흉내.
 * manual: 사용자가 마우스 DPI 를 직접 후보값으로 바꿈 → 1.
 */
export function cursorScale(candidateDpi: number, actualDpi: number, mode: CursorMode): number {
  return mode === "raw" ? candidateDpi / actualDpi : 1;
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
