// AOS 보조 계산 (SPEC 5.1a, 5.5). Windows 포인터 속도 6칸(배율 1.0) 기준.

import { CM_PER_INCH } from "./fps";
import { assertValid, checkPositive } from "./validate";

/** 마우스 DPI 조절 단위 기본값: 50의 배수면 50, 아니면 10 */
export function defaultDpiStep(dpi: number): number {
  return dpi % 50 === 0 ? 50 : 10;
}

/** 커서가 화면 가로를 끝까지 가는 데 필요한 마우스 이동 거리(cm) */
export function cmPerScreenWidth(screenWidthPx: number, dpi: number): number {
  assertValid([...checkPositive("screenWidthPx", screenWidthPx), ...checkPositive("dpi", dpi)]);
  return (screenWidthPx / dpi) * CM_PER_INCH;
}
