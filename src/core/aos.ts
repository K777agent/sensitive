// AOS 보조 계산 (SPEC 5.1a, 5.1b, 5.5).

import { CM_PER_INCH } from "./fps";
import { assertValid, checkPositive } from "./validate";

/** Windows 포인터 속도 칸(1~11)별 배율, "포인터 정확도 향상" 꺼짐 기준 */
export const POINTER_SPEED_MULTIPLIERS = [1 / 32, 1 / 16, 1 / 4, 1 / 2, 3 / 4, 1, 1.5, 2, 2.5, 3, 3.5] as const;
export const DEFAULT_POINTER_SPEED = 6;

export function pointerSpeedMultiplier(notch: number): number {
  if (!Number.isInteger(notch) || notch < 1 || notch > 11) {
    assertValid([{ field: "pointerSpeed", message: "1~11 사이의 정수여야 합니다" }]);
  }
  return POINTER_SPEED_MULTIPLIERS[notch - 1];
}

/** 마우스 DPI 조절 단위 기본값: 50의 배수면 50, 아니면 10 */
export function defaultDpiStep(dpi: number): number {
  return dpi % 50 === 0 ? 50 : 10;
}

/** 커서가 화면 가로를 끝까지 가는 데 필요한 마우스 이동 거리(cm) */
export function cmPerScreenWidth(screenWidthPx: number, dpi: number, osMultiplier = 1): number {
  assertValid([
    ...checkPositive("screenWidthPx", screenWidthPx),
    ...checkPositive("dpi", dpi),
    ...checkPositive("osMultiplier", osMultiplier),
  ]);
  return (screenWidthPx / (dpi * osMultiplier)) * CM_PER_INCH;
}

/** 화면 끝에서 끝까지를 패드 폭 안에서 움직일 수 있는 최소 DPI */
export function minDpiForPad(screenWidthPx: number, padWidthCm: number, osMultiplier = 1): number {
  assertValid([
    ...checkPositive("screenWidthPx", screenWidthPx),
    ...checkPositive("padWidthCm", padWidthCm),
    ...checkPositive("osMultiplier", osMultiplier),
  ]);
  return (screenWidthPx * CM_PER_INCH) / (padWidthCm * osMultiplier);
}
