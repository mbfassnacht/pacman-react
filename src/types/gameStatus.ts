export enum GAME_STATUS {
  // Start screen, before the first move.
  READY = "ready",
  IN_PROGRESS = "in_progress",
  PAUSED = "paused",
  LOST = "lost",
  WON = "won",
}

export type GameStatus = GAME_STATUS;
