import { COLOR } from "../types/color";
import { DIFFICULTY, Difficulty } from "../types/difficulty";
import { Position } from "../types/position";

// Duration of one game step. Every moving piece advances once per tick.
export const TICK_MS = 100;

// The game runs in logical units: a cell is always CELL_SIZE units wide, and
// the board is scaled as a whole to fit the screen.
export const CELL_SIZE = 60;

// How the board is fitted to the screen when a game starts: aim for
// CELLS_ON_SHORT_SIDE cells along the shorter side, with each cell drawn
// between MIN_CELL_PX and MAX_CELL_PX wide.
export const CELLS_ON_SHORT_SIDE = 8;
export const MIN_CELL_PX = 32;
export const MAX_CELL_PX = CELL_SIZE;
export const MIN_GRID_CELLS = 4;

// Distance a finger has to travel before it counts as a swipe.
export const SWIPE_THRESHOLD_PX = 24;
export const CHARACTER_SIZE = 60;
// Velocities must divide CELL_SIZE, so every piece lands exactly on the cells.
export const PLAYER_VELOCITY = 30;

// How far (in px) the player may be from a food cell and still eat it.
export const EAT_PRECISION = 18;
export const EAT_REACH = (CHARACTER_SIZE - EAT_PRECISION) / 2;

// Layout around the playfield, used to derive its size from the window.
export const SCENE_BORDER = 20;
export const HEADER_HEIGHT = 100;

// Ticks a ghost keeps its direction before picking a new random one at the
// next cell it reaches.
export const GHOST_TURN_INTERVAL = 5;

export const PLAYER_START: Position = { top: 0, left: 0 };

type GhostSetup = {
  velocity: number;
  colors: COLOR[];
};

export const GHOSTS_BY_DIFFICULTY: Record<Difficulty, GhostSetup> = {
  [DIFFICULTY.EASY]: {
    velocity: 15,
    colors: [COLOR.RED, COLOR.GREEN],
  },
  [DIFFICULTY.MEDIUM]: {
    velocity: 20,
    colors: [COLOR.RED, COLOR.GREEN, COLOR.BLUE],
  },
  [DIFFICULTY.ADVANCED]: {
    velocity: 30,
    colors: [COLOR.RED, COLOR.GREEN, COLOR.BLUE, COLOR.ORANGE],
  },
};
