// FPS 감도 변환 (SPEC 4장). 공통 단위는 cm/360.

import { getFpsGame, type FpsGame } from "./games";
import { assertValid, checkPositive, type FieldError } from "./validate";

export const CM_PER_INCH = 2.54;

export interface FpsSetting {
  gameId: string;
  sens: number;
  dpi: number;
  /** R6 의 MouseSensitivityMultiplierUnit. 생략하면 게임 기본값 */
  multiplier?: number;
}

/** 배율을 반영한 실제 yaw */
export function effectiveYaw(game: FpsGame, multiplier?: number): number {
  if (!game.multiplier || multiplier === undefined) return game.yaw;
  return game.yaw * (multiplier / game.multiplier.default);
}

function checkGame(field: string, gameId: string): FieldError[] {
  return getFpsGame(gameId) ? [] : [{ field, message: `지원하지 않는 FPS 게임입니다: ${gameId}` }];
}

function checkMultiplier(field: string, multiplier: number | undefined): FieldError[] {
  return multiplier === undefined ? [] : checkPositive(field, multiplier);
}

export function validateFpsSetting(s: FpsSetting): FieldError[] {
  return [
    ...checkGame("gameId", s.gameId),
    ...checkPositive("sens", s.sens),
    ...checkPositive("dpi", s.dpi),
    ...checkMultiplier("multiplier", s.multiplier),
  ];
}

function yawOf(gameId: string, multiplier?: number): number {
  return effectiveYaw(getFpsGame(gameId)!, multiplier);
}

export function cmPer360(s: FpsSetting): number {
  assertValid(validateFpsSetting(s));
  return (360 / (yawOf(s.gameId, s.multiplier) * s.sens * s.dpi)) * CM_PER_INCH;
}

export function sensForCm360(gameId: string, cm360: number, dpi: number, multiplier?: number): number {
  assertValid([
    ...checkGame("gameId", gameId),
    ...checkPositive("cm360", cm360),
    ...checkPositive("dpi", dpi),
    ...checkMultiplier("multiplier", multiplier),
  ]);
  return (360 * CM_PER_INCH) / (yawOf(gameId, multiplier) * cm360 * dpi);
}

export interface FpsTarget {
  gameId: string;
  /** 생략하면 원래 DPI 유지 */
  dpi?: number;
  multiplier?: number;
}

/** 같은 cm/360 이 되는 대상 게임 감도 */
export function convertSens(from: FpsSetting, to: FpsTarget): number {
  const dpi = to.dpi ?? from.dpi;
  assertValid([
    ...validateFpsSetting(from),
    ...checkGame("to.gameId", to.gameId),
    ...checkPositive("to.dpi", dpi),
    ...checkMultiplier("to.multiplier", to.multiplier),
  ]);
  return (
    from.sens *
    (yawOf(from.gameId, from.multiplier) / yawOf(to.gameId, to.multiplier)) *
    (from.dpi / dpi)
  );
}
