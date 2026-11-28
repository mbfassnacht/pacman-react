import { COLOR } from "../types/color";
import { DIFFICULTY } from "../types/difficulty";
import { DIRECTION } from "../types/direction";
import { GAME_STATUS } from "../types/gameStatus";
import { GHOST_TURN_INTERVAL } from "./config";
import {
  GameState,
  createGame,
  gameReducer,
  getBestTimeMs,
  getElapsedSeconds,
  getFoodAmount,
  getPoints,
} from "./reducer";

// A 600 x 480 board in logical units.
const grid = { columns: 10, rows: 8 };

const start = (state: GameState = createGame(grid)) =>
  gameReducer(state, { type: "START", grid });

const tick = (state: GameState, rolls: number[] = []) =>
  gameReducer(state, { type: "TICK", rolls });

const ticks = (state: GameState, count: number) => {
  for (let i = 0; i < count; i++) {
    state = tick(state);
  }
  return state;
};

// Parks the ghosts far from the player so they cannot end the game.
const withGhostsAt = (state: GameState, top: number, left: number) => ({
  ...state,
  ghosts: state.ghosts.map((ghost) => ({ ...ghost, position: { top, left } })),
});

describe("createGame", () => {
  it("waits on the start screen with medium difficulty", () => {
    const state = createGame(grid);
    expect(state.status).toBe(GAME_STATUS.READY);
    expect(state.difficulty).toBe(DIFFICULTY.MEDIUM);
    expect(state.ticks).toBe(0);
  });

  it("sizes the board from the grid", () => {
    const state = createGame(grid);
    expect(state.bounds).toEqual({ width: 600, height: 480 });
    expect(getFoodAmount(state)).toBe(80);
  });

  it("puts the player in the corner, already on the first food", () => {
    const state = createGame(grid);
    expect(state.player).toEqual({
      position: { top: 0, left: 0 },
      direction: DIRECTION.RIGHT,
      nextDirection: DIRECTION.RIGHT,
    });
    expect(getPoints(state)).toBe(1);
  });

  it.each([
    [DIFFICULTY.EASY, [COLOR.RED, COLOR.GREEN]],
    [DIFFICULTY.MEDIUM, [COLOR.RED, COLOR.GREEN, COLOR.BLUE]],
    [
      DIFFICULTY.ADVANCED,
      [COLOR.RED, COLOR.GREEN, COLOR.BLUE, COLOR.ORANGE],
    ],
  ])("creates the ghosts for %s", (difficulty, colors) => {
    const state = createGame(grid, difficulty);
    expect(state.ghosts.map((ghost) => ghost.color)).toEqual(colors);
    expect(new Set(state.ghosts.map((ghost) => ghost.id)).size).toBe(
      colors.length
    );
  });

  it("starts the ghosts in the middle of the board", () => {
    for (const ghost of createGame(grid).ghosts) {
      expect(ghost.position).toEqual({ top: 240, left: 300 });
    }
  });

  it("keeps the ghosts off the player on the smallest board", () => {
    const state = tick(
      gameReducer(createGame(grid), {
        type: "START",
        grid: { columns: 4, rows: 4 },
      })
    );
    expect(state.ghosts[0].position).toEqual({ top: 120, left: 100 });
    expect(state.status).toBe(GAME_STATUS.IN_PROGRESS);
  });
});

describe("SET_DIFFICULTY", () => {
  it("changes the ghosts before the game starts", () => {
    const state = gameReducer(createGame(grid), {
      type: "SET_DIFFICULTY",
      difficulty: DIFFICULTY.ADVANCED,
    });
    expect(state.difficulty).toBe(DIFFICULTY.ADVANCED);
    expect(state.ghosts).toHaveLength(4);
  });

  it("is ignored once the game is running", () => {
    const running = start();
    const state = gameReducer(running, {
      type: "SET_DIFFICULTY",
      difficulty: DIFFICULTY.EASY,
    });
    expect(state).toBe(running);
  });
});

describe("START", () => {
  it("starts a game and keeps the chosen difficulty", () => {
    const state = start(createGame(grid, DIFFICULTY.EASY));
    expect(state.status).toBe(GAME_STATUS.IN_PROGRESS);
    expect(state.difficulty).toBe(DIFFICULTY.EASY);
    expect(state.ghosts).toHaveLength(2);
  });

  it("resets a finished game completely", () => {
    const played = {
      ...ticks(withGhostsAt(start(), 400, 500), 6),
      status: GAME_STATUS.LOST,
    };
    const state = start(played);

    expect(state.status).toBe(GAME_STATUS.IN_PROGRESS);
    expect(state.ticks).toBe(0);
    expect(getPoints(state)).toBe(1);
    expect(state.player.position).toEqual({ top: 0, left: 0 });
    expect(state.ghosts[0].position).toEqual({ top: 240, left: 300 });
  });

  it("adopts a new board size", () => {
    const state = gameReducer(start(), {
      type: "START",
      grid: { columns: 5, rows: 3 },
    });
    expect(state.grid).toEqual({ columns: 5, rows: 3 });
    expect(state.bounds).toEqual({ width: 300, height: 180 });
  });
});

describe("pausing", () => {
  it("toggles between running and paused", () => {
    const paused = gameReducer(start(), { type: "TOGGLE_PAUSE" });
    expect(paused.status).toBe(GAME_STATUS.PAUSED);
    expect(gameReducer(paused, { type: "TOGGLE_PAUSE" }).status).toBe(
      GAME_STATUS.IN_PROGRESS
    );
  });

  it("freezes the game while paused and resumes where it left off", () => {
    const running = ticks(withGhostsAt(start(), 400, 500), 3);
    const paused = gameReducer(running, { type: "PAUSE" });

    expect(ticks(paused, 5)).toBe(paused);

    const resumed = tick(gameReducer(paused, { type: "TOGGLE_PAUSE" }));
    expect(resumed.ticks).toBe(4);
    expect(resumed.player.position).toEqual({ top: 0, left: 120 });
  });

  it.each([GAME_STATUS.READY, GAME_STATUS.WON, GAME_STATUS.LOST])(
    "cannot pause or resume a game that is %s",
    (status) => {
      const state = { ...createGame(grid), status };
      expect(gameReducer(state, { type: "TOGGLE_PAUSE" })).toBe(state);
      expect(gameReducer(state, { type: "PAUSE" })).toBe(state);
    }
  );

  it("PAUSE never resumes a paused game", () => {
    const paused = gameReducer(start(), { type: "PAUSE" });
    expect(gameReducer(paused, { type: "PAUSE" })).toBe(paused);
  });
});

describe("best times", () => {
  // One tick away from winning: only the food at index 1 is left.
  const almostWon = (state: GameState): GameState => ({
    ...withGhostsAt(state, 400, 500),
    ticks: 300,
    player: { ...state.player, position: { top: 0, left: 30 } },
    eatenFood: new Set(
      Array.from({ length: 80 }, (_, index) => index).filter(
        (index) => index !== 1
      )
    ),
  });

  it("records the first win as the best time", () => {
    const won = tick(almostWon(start()));
    expect(won.status).toBe(GAME_STATUS.WON);
    expect(won.isNewBest).toBe(true);
    expect(getBestTimeMs(won)).toBe(30100);
  });

  it("keeps a faster earlier time", () => {
    const state = { ...almostWon(start()), bestTimes: { "medium:10x8": 20000 } };
    const won = tick(state);
    expect(won.isNewBest).toBe(false);
    expect(getBestTimeMs(won)).toBe(20000);
  });

  it("replaces a slower earlier time", () => {
    const state = { ...almostWon(start()), bestTimes: { "medium:10x8": 99000 } };
    const won = tick(state);
    expect(won.isNewBest).toBe(true);
    expect(getBestTimeMs(won)).toBe(30100);
  });

  it("tracks each difficulty and board size separately", () => {
    const won = tick(almostWon(start()));
    const easy = gameReducer(
      { ...won, status: GAME_STATUS.READY },
      { type: "SET_DIFFICULTY", difficulty: DIFFICULTY.EASY }
    );
    const smaller = gameReducer(won, {
      type: "START",
      grid: { columns: 5, rows: 5 },
    });

    expect(getBestTimeMs(easy)).toBeUndefined();
    expect(getBestTimeMs(smaller)).toBeUndefined();
    expect(smaller.bestTimes).toBe(won.bestTimes);
  });

  it("survives a restart and clears the new-best flag", () => {
    const restarted = start(tick(almostWon(start())));
    expect(restarted.isNewBest).toBe(false);
    expect(getBestTimeMs(restarted)).toBe(30100);
  });

  it("is not recorded when the game is lost", () => {
    const lost = tick(withGhostsAt(start(), 0, 100));
    expect(lost.status).toBe(GAME_STATUS.LOST);
    expect(lost.bestTimes).toEqual({});
  });
});

describe("SET_DIRECTION", () => {
  const turn = (state: GameState, direction: DIRECTION) =>
    gameReducer(state, { type: "SET_DIRECTION", direction });

  it("turns the player on the next tick when it is on a cell", () => {
    const state = tick(turn(start(), DIRECTION.DOWN));
    expect(state.player.direction).toBe(DIRECTION.DOWN);
    expect(state.player.position).toEqual({ top: 30, left: 0 });
  });

  it("holds a turn until the player reaches the next cell", () => {
    // One tick in, the player is halfway between two cells.
    let state = turn(tick(withGhostsAt(start(), 400, 500)), DIRECTION.DOWN);
    expect(state.player.direction).toBe(DIRECTION.RIGHT);

    state = tick(state);
    expect(state.player.direction).toBe(DIRECTION.RIGHT);
    expect(state.player.position).toEqual({ top: 0, left: 60 });

    state = tick(state);
    expect(state.player.direction).toBe(DIRECTION.DOWN);
    expect(state.player.position).toEqual({ top: 30, left: 60 });
  });

  it("reverses straight away, even between two cells", () => {
    const state = tick(
      turn(tick(withGhostsAt(start(), 400, 500)), DIRECTION.LEFT)
    );
    expect(state.player.direction).toBe(DIRECTION.LEFT);
    expect(state.player.position).toEqual({ top: 0, left: 0 });
  });

  it("only the last direction asked for counts", () => {
    let state = tick(withGhostsAt(start(), 400, 500));
    state = turn(turn(state, DIRECTION.DOWN), DIRECTION.UP);
    state = ticks(state, 2);
    expect(state.player.direction).toBe(DIRECTION.UP);
  });

  it("returns the same state when the direction was already asked for", () => {
    const state = start();
    expect(
      gameReducer(state, { type: "SET_DIRECTION", direction: DIRECTION.RIGHT })
    ).toBe(state);
  });
});

describe("TICK", () => {
  it.each([
    GAME_STATUS.READY,
    GAME_STATUS.PAUSED,
    GAME_STATUS.WON,
    GAME_STATUS.LOST,
  ])(
    "does nothing while the game is %s",
    (status) => {
      const state = { ...createGame(grid), status };
      expect(tick(state)).toBe(state);
    }
  );

  it("does not mutate the previous state", () => {
    const state = start();
    const snapshot = JSON.stringify(state);
    const eatenBefore = Array.from(state.eatenFood);

    ticks(state, 4);

    expect(JSON.stringify(state)).toBe(snapshot);
    expect(Array.from(state.eatenFood)).toEqual(eatenBefore);
  });

  it("moves the player and counts the time", () => {
    const state = tick(start());
    expect(state.player.position).toEqual({ top: 0, left: 30 });
    expect(state.ticks).toBe(1);
  });

  it("reports elapsed time in whole seconds", () => {
    const state = withGhostsAt(start(), 400, 500);
    expect(getElapsedSeconds(ticks(state, 9))).toBe(0);
    expect(getElapsedSeconds(ticks(state, 10))).toBe(1);
  });

  it("eats one food per cell and never the same one twice", () => {
    let state = withGhostsAt(start(), 400, 500);

    state = tick(state); // left: 30, between two foods
    expect(getPoints(state)).toBe(1);

    state = tick(state); // left: 60, on the second food
    expect(getPoints(state)).toBe(2);
    expect(state.eatenFood.has(1)).toBe(true);

    // Walk back over the food that is already gone.
    state = gameReducer(state, {
      type: "SET_DIRECTION",
      direction: DIRECTION.LEFT,
    });
    state = ticks(state, 4);
    expect(state.player.position).toEqual({ top: 0, left: 0 });
    expect(getPoints(state)).toBe(2);
  });

  it("keeps a ghost on its course until it is time to turn", () => {
    let state = start();
    const ghost = () => state.ghosts[0];

    for (let i = 1; i <= GHOST_TURN_INTERVAL; i++) {
      state = tick(state, [0.99, 0.99, 0.99]);
      expect(ghost().direction).toBe(DIRECTION.LEFT);
      expect(ghost().position).toEqual({ top: 240, left: 300 - 20 * i });
    }

    // Due a turn, but at left: 200 it is between two cells, so it carries on.
    state = tick(state, [0.5, 0.99, 0.99]);
    expect(ghost().direction).toBe(DIRECTION.LEFT);
    expect(ghost().position).toEqual({ top: 240, left: 180 });

    state = tick(state, [0.5, 0.99, 0.99]);
    expect(ghost().direction).toBe(DIRECTION.DOWN);
    expect(ghost().position).toEqual({ top: 260, left: 180 });
    expect(ghost().ticksSinceTurn).toBe(0);
    expect(state.ghosts[1].direction).toBe(DIRECTION.RIGHT);
  });

  it.each([DIFFICULTY.EASY, DIFFICULTY.MEDIUM, DIFFICULTY.ADVANCED])(
    "keeps everything on the lanes of the grid on %s",
    (difficulty) => {
      // Deterministic pseudo-random input, so a failure is reproducible.
      let seed = 7;
      const random = () => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return seed / 2147483648;
      };
      const directions = Object.values(DIRECTION);
      const onLane = ({ top, left }: { top: number; left: number }) =>
        top % 60 === 0 || left % 60 === 0;
      let state = start(createGame(grid, difficulty));

      for (let i = 0; i < 2000; i++) {
        if (state.status !== GAME_STATUS.IN_PROGRESS) {
          state = start(state);
        }
        state = gameReducer(state, {
          type: "SET_DIRECTION",
          direction: directions[Math.floor(random() * directions.length)],
        });
        state = tick(state, state.ghosts.map(random));

        expect(onLane(state.player.position)).toBe(true);
        for (const ghost of state.ghosts) {
          expect(onLane(ghost.position)).toBe(true);
        }
      }
    }
  );

  it.each([
    [DIFFICULTY.EASY, 15],
    [DIFFICULTY.MEDIUM, 20],
    [DIFFICULTY.ADVANCED, 30],
  ])("moves the ghosts at the %s speed", (difficulty, velocity) => {
    const state = tick(start(createGame(grid, difficulty)));
    expect(state.ghosts[0].position.left).toBe(300 - velocity);
  });

  it("is lost when a ghost reaches the player", () => {
    // The ghost moves left onto the player's row and overlaps it.
    const state = tick(withGhostsAt(start(), 0, 100));
    expect(state.status).toBe(GAME_STATUS.LOST);
  });

  it("is not lost when a ghost is merely close", () => {
    const state = tick(withGhostsAt(start(), 0, 130));
    expect(state.status).toBe(GAME_STATUS.IN_PROGRESS);
  });

  it("is won when the last food is eaten", () => {
    const state = {
      ...withGhostsAt(start(), 400, 500),
      // Everything is eaten except the food at index 1 ({ top: 0, left: 60 }).
      eatenFood: new Set(
        Array.from({ length: 80 }, (_, index) => index).filter(
          (index) => index !== 1
        )
      ),
    };

    const almost = tick(state);
    expect(almost.status).toBe(GAME_STATUS.IN_PROGRESS);

    const won = tick(almost);
    expect(won.status).toBe(GAME_STATUS.WON);
    expect(getPoints(won)).toBe(getFoodAmount(won));
  });

  it("wins rather than loses when the last food is eaten next to a ghost", () => {
    const state = {
      ...withGhostsAt(start(), 0, 100),
      eatenFood: new Set(Array.from({ length: 80 }, (_, index) => index)),
    };
    expect(tick(state).status).toBe(GAME_STATUS.WON);
  });

  it("can be won by walking the whole board", () => {
    // Serpentine over a small board with the ghosts removed.
    let state: GameState = {
      ...gameReducer(createGame(grid), {
        type: "START",
        grid: { columns: 3, rows: 2 },
      }),
      ghosts: [],
    };
    const go = (direction: DIRECTION, count: number) => {
      state = gameReducer(state, { type: "SET_DIRECTION", direction });
      state = ticks(state, count);
    };

    go(DIRECTION.RIGHT, 4);
    go(DIRECTION.DOWN, 2);
    expect(state.status).toBe(GAME_STATUS.IN_PROGRESS);
    go(DIRECTION.LEFT, 4);

    expect(state.status).toBe(GAME_STATUS.WON);
    expect(getPoints(state)).toBe(6);
  });
});
