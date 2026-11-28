import { Difficulty } from "../types/difficulty";
import { Grid } from "./logic";

// Fastest win in ms per board, keyed by `bestTimeKey`.
export type BestTimes = Readonly<Record<string, number>>;

const STORAGE_KEY = "pacman-react:best-times";

// Times are only comparable on the same difficulty and board size.
export function bestTimeKey(difficulty: Difficulty, grid: Grid): string {
  return `${difficulty}:${grid.columns}x${grid.rows}`;
}

// Returns the same object when `timeMs` does not beat the stored time.
export function recordTime(
  bestTimes: BestTimes,
  key: string,
  timeMs: number
): BestTimes {
  const best = bestTimes[key];

  return best !== undefined && best <= timeMs
    ? bestTimes
    : { ...bestTimes, [key]: timeMs };
}

export function formatTime(timeMs: number): string {
  return (timeMs / 1000).toFixed(1) + "s";
}

// Whole seconds as a m:ss clock.
export function formatClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);

  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

type ReadableStorage = Pick<Storage, "getItem">;
type WritableStorage = Pick<Storage, "setItem">;

// Storage can be missing or blocked (private mode), so both helpers fail soft.
export function loadBestTimes(
  storage: ReadableStorage = window.localStorage
): BestTimes {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? "{}");
    if (typeof parsed !== "object" || parsed === null) {
      return {};
    }

    const bestTimes: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
        bestTimes[key] = value;
      }
    }
    return bestTimes;
  } catch {
    return {};
  }
}

export function saveBestTimes(
  bestTimes: BestTimes,
  storage: WritableStorage = window.localStorage
): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(bestTimes));
  } catch {
    // Losing a best time is not worth interrupting the game for.
  }
}
