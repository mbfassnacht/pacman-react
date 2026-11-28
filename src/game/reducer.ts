import { COLOR } from "../types/color";
import { DIFFICULTY, Difficulty } from "../types/difficulty";
import { DIRECTION, Direction } from "../types/direction";
import { GAME_STATUS, GameStatus } from "../types/gameStatus";
import { Position } from "../types/position";
import {
  CELL_SIZE,
  CHARACTER_SIZE,
  EAT_REACH,
  GHOSTS_BY_DIFFICULTY,
  GHOST_TURN_INTERVAL,
  PLAYER_START,
  PLAYER_VELOCITY,
  TICK_MS,
} from "./config";
import {
  Bounds,
  Grid,
  canTurn,
  clampToBounds,
  collides,
  directionFromRoll,
  foodIndexAt,
  gridBounds,
  gridCenter,
  isOnCell,
  move,
} from "./logic";
import { BestTimes, bestTimeKey, recordTime } from "./bestTimes";

export type Player = {
  position: Position;
  // Direction the player is travelling in.
  direction: Direction;
  // Direction the player asked for; taken as soon as the grid allows it.
  nextDirection: Direction;
};

export type Ghost = {
  id: string;
  color: COLOR;
  position: Position;
  direction: Direction;
  ticksSinceTurn: number;
};

export type GameState = {
  status: GameStatus;
  difficulty: Difficulty;
  // Food cells on the board, and the board size in logical units.
  grid: Grid;
  bounds: Bounds;
  player: Player;
  ghosts: Ghost[];
  // Indexes (row * columns + column) of the food already eaten.
  eatenFood: ReadonlySet<number>;
  // Game steps played so far.
  ticks: number;
  bestTimes: BestTimes;
  // Whether the win that ended this game set a new best time.
  isNewBest: boolean;
};

export type GameAction =
  // Starts a fresh game on a board of the given size.
  | { type: "START"; grid: Grid }
  | { type: "PAUSE" }
  | { type: "TOGGLE_PAUSE" }
  | { type: "SET_DIFFICULTY"; difficulty: Difficulty }
  | { type: "SET_DIRECTION"; direction: Direction }
  // Advances the game one step. `rolls` holds one random number in [0, 1)
  // per ghost, so the reducer itself stays pure.
  | { type: "TICK"; rolls: number[] };

function eat(
  eatenFood: ReadonlySet<number>,
  player: Position,
  grid: Grid
): ReadonlySet<number> {
  const index = foodIndexAt(player, grid, CELL_SIZE, EAT_REACH);

  if (index === null || eatenFood.has(index)) {
    return eatenFood;
  }
  return new Set(eatenFood).add(index);
}

function createGhosts(difficulty: Difficulty, grid: Grid): Ghost[] {
  const position = gridCenter(grid, CELL_SIZE);

  return GHOSTS_BY_DIFFICULTY[difficulty].colors.map((color, index) => ({
    id: "ghost" + (index + 1),
    color,
    position,
    direction: DIRECTION.LEFT,
    ticksSinceTurn: 0,
  }));
}

export function createGame(
  grid: Grid,
  difficulty: Difficulty = DIFFICULTY.MEDIUM,
  status: GameStatus = GAME_STATUS.READY,
  bestTimes: BestTimes = {}
): GameState {
  const bounds = gridBounds(grid, CELL_SIZE);
  const position = clampToBounds(PLAYER_START, bounds, CHARACTER_SIZE);

  return {
    status,
    difficulty,
    grid,
    bounds,
    player: {
      position,
      direction: DIRECTION.RIGHT,
      nextDirection: DIRECTION.RIGHT,
    },
    ghosts: createGhosts(difficulty, grid),
    // The food under the starting position is eaten right away.
    eatenFood: eat(new Set(), position, grid),
    ticks: 0,
    bestTimes,
    isNewBest: false,
  };
}

function moveGhost(
  ghost: Ghost,
  roll: number,
  velocity: number,
  bounds: Bounds
): Ghost {
  const turns =
    ghost.ticksSinceTurn >= GHOST_TURN_INTERVAL &&
    isOnCell(ghost.position, CELL_SIZE);
  const direction = turns ? directionFromRoll(roll) : ghost.direction;

  return {
    ...ghost,
    direction,
    ticksSinceTurn: turns ? 0 : ghost.ticksSinceTurn + 1,
    position: move(ghost.position, direction, velocity, bounds, CHARACTER_SIZE),
  };
}

function tick(state: GameState, rolls: number[]): GameState {
  if (state.status !== GAME_STATUS.IN_PROGRESS) {
    return state;
  }

  const { player } = state;
  const direction = canTurn(
    player.position,
    player.direction,
    player.nextDirection,
    CELL_SIZE
  )
    ? player.nextDirection
    : player.direction;
  const position = move(
    player.position,
    direction,
    PLAYER_VELOCITY,
    state.bounds,
    CHARACTER_SIZE
  );
  const eatenFood = eat(state.eatenFood, position, state.grid);
  const next: GameState = {
    ...state,
    player: { ...player, position, direction },
    eatenFood,
    ticks: state.ticks + 1,
  };

  // Eating the last food wins the game before the ghosts get to move.
  const foodAmount = getFoodAmount(state);
  if (foodAmount > 0 && eatenFood.size >= foodAmount) {
    const bestTimes = recordTime(
      state.bestTimes,
      bestTimeKey(state.difficulty, state.grid),
      getElapsedMs(next)
    );

    return {
      ...next,
      status: GAME_STATUS.WON,
      bestTimes,
      isNewBest: bestTimes !== state.bestTimes,
    };
  }

  const { velocity } = GHOSTS_BY_DIFFICULTY[state.difficulty];
  const ghosts = state.ghosts.map((ghost, index) =>
    moveGhost(ghost, rolls[index] ?? 0, velocity, state.bounds)
  );
  const isCaught = ghosts.some((ghost) =>
    collides(position, ghost.position, CHARACTER_SIZE)
  );

  return {
    ...next,
    ghosts,
    status: isCaught ? GAME_STATUS.LOST : GAME_STATUS.IN_PROGRESS,
  };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "START":
      return createGame(
        action.grid,
        state.difficulty,
        GAME_STATUS.IN_PROGRESS,
        state.bestTimes
      );
    case "PAUSE":
      return state.status === GAME_STATUS.IN_PROGRESS
        ? { ...state, status: GAME_STATUS.PAUSED }
        : state;
    case "TOGGLE_PAUSE":
      if (state.status === GAME_STATUS.IN_PROGRESS) {
        return { ...state, status: GAME_STATUS.PAUSED };
      }
      return state.status === GAME_STATUS.PAUSED
        ? { ...state, status: GAME_STATUS.IN_PROGRESS }
        : state;
    case "SET_DIFFICULTY":
      // The difficulty can only be chosen before the game starts.
      return state.status === GAME_STATUS.READY
        ? createGame(
            state.grid,
            action.difficulty,
            GAME_STATUS.READY,
            state.bestTimes
          )
        : state;
    case "SET_DIRECTION":
      return state.player.nextDirection === action.direction
        ? state
        : {
            ...state,
            player: { ...state.player, nextDirection: action.direction },
          };
    case "TICK":
      return tick(state, action.rolls);
    default:
      return state;
  }
}

export function getPoints(state: GameState): number {
  return state.eatenFood.size;
}

export function getFoodAmount(state: GameState): number {
  return state.grid.columns * state.grid.rows;
}

export function getElapsedMs(state: GameState): number {
  return state.ticks * TICK_MS;
}

export function getElapsedSeconds(state: GameState): number {
  return Math.floor(getElapsedMs(state) / 1000);
}

// Best time in ms for the current difficulty and board, if there is one.
export function getBestTimeMs(state: GameState): number | undefined {
  return state.bestTimes[bestTimeKey(state.difficulty, state.grid)];
}
