import { DIRECTION, Direction } from "../types/direction";
import { Position } from "../types/position";
import {
  CELLS_ON_SHORT_SIDE,
  MAX_CELL_PX,
  MIN_CELL_PX,
  MIN_GRID_CELLS,
} from "./config";

// Size of the playfield in px.
export type Bounds = {
  width: number;
  height: number;
};

// Food cells that fit in the playfield.
export type Grid = {
  columns: number;
  rows: number;
};

// Picks how many cells the board gets for a screen area of `viewport` px.
export function fitGrid(viewport: Bounds): Grid {
  const shortSide = Math.min(viewport.width, viewport.height);
  const cellPx = Math.min(
    Math.max(shortSide / CELLS_ON_SHORT_SIDE, MIN_CELL_PX),
    MAX_CELL_PX
  );

  return {
    columns: Math.max(Math.floor(viewport.width / cellPx), MIN_GRID_CELLS),
    rows: Math.max(Math.floor(viewport.height / cellPx), MIN_GRID_CELLS),
  };
}

// Size of the board in logical units.
export function gridBounds(grid: Grid, cellSize: number): Bounds {
  return {
    width: grid.columns * cellSize,
    height: grid.rows * cellSize,
  };
}

// Factor that shrinks the board so it fits in `viewport` px. Never enlarges.
export function scaleToFit(bounds: Bounds, viewport: Bounds): number {
  if (bounds.width <= 0 || bounds.height <= 0) {
    return 1;
  }
  const scale = Math.min(
    viewport.width / bounds.width,
    viewport.height / bounds.height,
    1
  );

  return Math.max(scale, 0.1);
}

// Origin of the cell in the middle of the board.
export function gridCenter(grid: Grid, cellSize: number): Position {
  return {
    top: Math.floor(grid.rows / 2) * cellSize,
    left: Math.floor(grid.columns / 2) * cellSize,
  };
}

function clamp(value: number, max: number): number {
  return Math.max(0, Math.min(value, max));
}

// Keeps a square of `size` px fully inside the playfield.
export function clampToBounds(
  position: Position,
  bounds: Bounds,
  size: number
): Position {
  return {
    top: clamp(position.top, bounds.height - size),
    left: clamp(position.left, bounds.width - size),
  };
}

export function move(
  position: Position,
  direction: Direction,
  velocity: number,
  bounds: Bounds,
  size: number
): Position {
  let { top, left } = position;

  switch (direction) {
    case DIRECTION.LEFT:
      left -= velocity;
      break;
    case DIRECTION.RIGHT:
      left += velocity;
      break;
    case DIRECTION.UP:
      top -= velocity;
      break;
    default:
      top += velocity;
  }

  return clampToBounds({ top, left }, bounds, size);
}

// Index along one axis of the cell whose origin lies in
// (coordinate - reach, coordinate + reach], or null if there is none.
function cellInReach(
  coordinate: number,
  cellCount: number,
  cellSize: number,
  reach: number
): number | null {
  const cell = Math.floor((coordinate + reach) / cellSize);
  const isInReach = cell * cellSize > coordinate - reach;

  return isInReach && cell >= 0 && cell < cellCount ? cell : null;
}

// Index of the food the player is standing on, or null if there is none.
export function foodIndexAt(
  player: Position,
  grid: Grid,
  cellSize: number,
  reach: number
): number | null {
  const column = cellInReach(player.left, grid.columns, cellSize, reach);
  const row = cellInReach(player.top, grid.rows, cellSize, reach);

  return column === null || row === null ? null : row * grid.columns + column;
}

export function foodPosition(
  index: number,
  grid: Grid,
  cellSize: number
): Position {
  return {
    top: Math.floor(index / grid.columns) * cellSize,
    left: (index % grid.columns) * cellSize,
  };
}

// Whether two squares of `size` px overlap.
export function collides(a: Position, b: Position, size: number): boolean {
  return Math.abs(a.left - b.left) < size && Math.abs(a.top - b.top) < size;
}

const TURN_OPTIONS: Direction[] = [
  DIRECTION.LEFT,
  DIRECTION.UP,
  DIRECTION.DOWN,
  DIRECTION.RIGHT,
];

// Maps a random roll in [0, 1) to a direction.
export function directionFromRoll(roll: number): Direction {
  const index = Math.min(
    Math.max(Math.floor(roll * TURN_OPTIONS.length), 0),
    TURN_OPTIONS.length - 1
  );

  return TURN_OPTIONS[index];
}

// Direction of a finger movement of (dx, dy) px, or null if it is too short.
export function directionFromSwipe(
  dx: number,
  dy: number,
  threshold: number
): Direction | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) {
    return null;
  }
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? DIRECTION.RIGHT : DIRECTION.LEFT;
  }
  return dy > 0 ? DIRECTION.DOWN : DIRECTION.UP;
}

// Whether a position sits exactly on a cell, where the lanes cross.
export function isOnCell(position: Position, cellSize: number): boolean {
  return position.top % cellSize === 0 && position.left % cellSize === 0;
}

const OPPOSITES: Record<Direction, Direction> = {
  [DIRECTION.LEFT]: DIRECTION.RIGHT,
  [DIRECTION.RIGHT]: DIRECTION.LEFT,
  [DIRECTION.UP]: DIRECTION.DOWN,
  [DIRECTION.DOWN]: DIRECTION.UP,
};

// Pieces travel along the lanes of the grid: they can reverse anywhere, but
// only turn onto another lane when they are exactly on a cell.
export function canTurn(
  position: Position,
  current: Direction,
  wanted: Direction,
  cellSize: number
): boolean {
  return OPPOSITES[current] === wanted || isOnCell(position, cellSize);
}
