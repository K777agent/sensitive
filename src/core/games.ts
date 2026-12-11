// 지원 게임 목록 (SPEC 6장).

export type Genre = "fps" | "aos";

export type FpsGameId = "cs2" | "valorant" | "overwatch2" | "apex" | "r6siege" | "cod";
export type AosGameId = "lol" | "dota2" | "eternalreturn";
export type GameId = FpsGameId | AosGameId;

export interface FpsGame {
  id: FpsGameId;
  name: string;
  genre: "fps";
  /** 감도 1.0, 배율 기본값일 때 1카운트당 회전 각도(도) */
  yaw: number;
  /** 게임에 입력할 수 있는 감도 최소 단위 (SPEC 10장: 게임별 값 미확정, 기본 0.001) */
  step: number;
  /** 설정 파일 배율이 있는 게임 (R6): yaw 는 default 배율 기준 */
  multiplier?: { name: string; default: number };
}

export interface AosGame {
  id: AosGameId;
  name: string;
  genre: "aos";
}

export type Game = FpsGame | AosGame;

const DEFAULT_SENS_STEP = 0.001;

export const FPS_GAMES: readonly FpsGame[] = [
  { id: "cs2", name: "Counter-Strike 2", genre: "fps", yaw: 0.022, step: DEFAULT_SENS_STEP },
  { id: "valorant", name: "Valorant", genre: "fps", yaw: 0.07, step: DEFAULT_SENS_STEP },
  { id: "overwatch2", name: "Overwatch 2", genre: "fps", yaw: 0.0066, step: DEFAULT_SENS_STEP },
  { id: "apex", name: "Apex Legends", genre: "fps", yaw: 0.022, step: DEFAULT_SENS_STEP },
  {
    id: "r6siege",
    name: "Rainbow Six Siege",
    genre: "fps",
    yaw: 0.00572958,
    step: DEFAULT_SENS_STEP,
    multiplier: { name: "MouseSensitivityMultiplierUnit", default: 0.02 },
  },
  { id: "cod", name: "Call of Duty", genre: "fps", yaw: 0.0066, step: DEFAULT_SENS_STEP },
];

export const AOS_GAMES: readonly AosGame[] = [
  { id: "lol", name: "리그 오브 레전드", genre: "aos" },
  { id: "dota2", name: "도타 2", genre: "aos" },
  { id: "eternalreturn", name: "이터널 리턴", genre: "aos" },
];

export const GAMES: readonly Game[] = [...FPS_GAMES, ...AOS_GAMES];

export function gamesByGenre(genre: Genre): readonly Game[] {
  return genre === "fps" ? FPS_GAMES : AOS_GAMES;
}

export function getGame(id: string): Game | undefined {
  return GAMES.find((g) => g.id === id);
}

export function getFpsGame(id: string): FpsGame | undefined {
  return FPS_GAMES.find((g) => g.id === id);
}
