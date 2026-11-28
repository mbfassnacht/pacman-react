import { DIRECTION } from "../types/direction";
import {
  canTurn,
  clampToBounds,
  collides,
  directionFromRoll,
  directionFromSwipe,
  fitGrid,
  foodIndexAt,
  foodPosition,
  gridBounds,
  gridCenter,
  isOnCell,
  move,
  scaleToFit,
} from "./logic";

const bounds = { width: 600, height: 300 };

describe("fitGrid", () => {
  it("uses full-size cells on a large screen", () => {
    expect(fitGrid({ width: 1420, height: 680 })).toEqual({
      columns: 23,
      rows: 11,
    });
  });

  it("uses the whole width when it is an exact multiple of the cell", () => {
    expect(fitGrid({ width: 600, height: 480 })).toEqual({
      columns: 10,
      rows: 8,
    });
  });

  it("shrinks the cells on a phone so the board stays playable", () => {
    // 355 / 8 = ~44px cells.
    expect(fitGrid({ width: 355, height: 547 })).toEqual({
      columns: 8,
      rows: 12,
    });
  });

  it("never goes below the minimum board", () => {
    expect(fitGrid({ width: 50, height: 50 })).toEqual({ columns: 4, rows: 4 });
    expect(fitGrid({ width: -20, height: -120 })).toEqual({
      columns: 4,
      rows: 4,
    });
  });
});

describe("gridBounds", () => {
  it("is the grid in logical units", () => {
    expect(gridBounds({ columns: 8, rows: 12 }, 60)).toEqual({
      width: 480,
      height: 720,
    });
  });
});

describe("scaleToFit", () => {
  const board = { width: 600, height: 480 };

  it("keeps full size when the board fits", () => {
    expect(scaleToFit(board, { width: 600, height: 480 })).toBe(1);
    expect(scaleToFit(board, { width: 2000, height: 1000 })).toBe(1);
  });

  it("shrinks by the tighter of the two axes", () => {
    expect(scaleToFit(board, { width: 300, height: 480 })).toBe(0.5);
    expect(scaleToFit(board, { width: 600, height: 120 })).toBe(0.25);
  });

  it("makes every fitted board fit its own viewport", () => {
    for (const viewport of [
      { width: 355, height: 547 },
      { width: 1004, height: 648 },
      { width: 100, height: 900 },
    ]) {
      const fitted = gridBounds(fitGrid(viewport), 60);
      const scale = scaleToFit(fitted, viewport);
      expect(fitted.width * scale).toBeLessThanOrEqual(viewport.width + 1e-9);
      expect(fitted.height * scale).toBeLessThanOrEqual(viewport.height + 1e-9);
    }
  });

  it("stays positive for a collapsed window", () => {
    expect(scaleToFit(board, { width: 0, height: -100 })).toBeGreaterThan(0);
  });
});

describe("gridCenter", () => {
  it("is the origin of the middle cell", () => {
    expect(gridCenter({ columns: 10, rows: 8 }, 60)).toEqual({
      top: 240,
      left: 300,
    });
    expect(gridCenter({ columns: 5, rows: 5 }, 60)).toEqual({
      top: 120,
      left: 120,
    });
  });
});

describe("directionFromSwipe", () => {
  it("ignores movements shorter than the threshold", () => {
    expect(directionFromSwipe(10, -23, 24)).toBeNull();
    expect(directionFromSwipe(0, 0, 24)).toBeNull();
  });

  it("follows the dominant axis", () => {
    expect(directionFromSwipe(40, 10, 24)).toBe(DIRECTION.RIGHT);
    expect(directionFromSwipe(-40, 30, 24)).toBe(DIRECTION.LEFT);
    expect(directionFromSwipe(10, 40, 24)).toBe(DIRECTION.DOWN);
    expect(directionFromSwipe(-30, -40, 24)).toBe(DIRECTION.UP);
  });
});

describe("move", () => {
  const start = { top: 120, left: 120 };

  it.each([
    [DIRECTION.LEFT, { top: 120, left: 90 }],
    [DIRECTION.RIGHT, { top: 120, left: 150 }],
    [DIRECTION.UP, { top: 90, left: 120 }],
    [DIRECTION.DOWN, { top: 150, left: 120 }],
  ])("moves %s by the velocity", (direction, expected) => {
    expect(move(start, direction, 30, bounds, 60)).toEqual(expected);
  });

  it("stops at the top and left edges", () => {
    const corner = { top: 10, left: 10 };
    expect(move(corner, DIRECTION.LEFT, 30, bounds, 60).left).toBe(0);
    expect(move(corner, DIRECTION.UP, 30, bounds, 60).top).toBe(0);
  });

  it("stops at the bottom and right edges, keeping the piece inside", () => {
    const corner = { top: 230, left: 530 };
    expect(move(corner, DIRECTION.RIGHT, 30, bounds, 60).left).toBe(540);
    expect(move(corner, DIRECTION.DOWN, 30, bounds, 60).top).toBe(240);
  });

  it("does not mutate the position it is given", () => {
    move(start, DIRECTION.LEFT, 30, bounds, 60);
    expect(start).toEqual({ top: 120, left: 120 });
  });
});

describe("clampToBounds", () => {
  it("pulls a position outside the playfield back in", () => {
    expect(clampToBounds({ top: 300, left: 300 }, { width: 200, height: 100 }, 60))
      .toEqual({ top: 40, left: 140 });
  });

  it("falls back to the origin when the playfield is too small", () => {
    expect(clampToBounds({ top: 300, left: 300 }, { width: 30, height: 30 }, 60))
      .toEqual({ top: 0, left: 0 });
  });
});

describe("foodIndexAt", () => {
  const grid = { columns: 10, rows: 5 };
  const at = (top: number, left: number) =>
    foodIndexAt({ top, left }, grid, 60, 21);

  it("finds the food the player is exactly on", () => {
    expect(at(0, 0)).toBe(0);
    expect(at(0, 60)).toBe(1);
    expect(at(60, 0)).toBe(10);
    expect(at(240, 540)).toBe(49);
  });

  it("finds nothing halfway between two foods", () => {
    expect(at(0, 30)).toBeNull();
    expect(at(30, 0)).toBeNull();
  });

  it("reaches a food that is within the eat precision", () => {
    expect(at(0, 45)).toBe(1);
    expect(at(0, 80)).toBe(1);
  });

  it("does not reach a food just outside the eat precision", () => {
    expect(at(0, 38)).toBeNull();
    expect(at(0, 81)).toBeNull();
  });

  it("finds nothing outside the grid", () => {
    expect(at(0, 600)).toBeNull();
    expect(at(300, 0)).toBeNull();
    expect(foodIndexAt({ top: 0, left: 0 }, { columns: 0, rows: 0 }, 60, 21))
      .toBeNull();
  });
});

describe("foodPosition", () => {
  const grid = { columns: 10, rows: 5 };

  it("lays food out row by row", () => {
    expect(foodPosition(0, grid, 60)).toEqual({ top: 0, left: 0 });
    expect(foodPosition(9, grid, 60)).toEqual({ top: 0, left: 540 });
    expect(foodPosition(10, grid, 60)).toEqual({ top: 60, left: 0 });
    expect(foodPosition(49, grid, 60)).toEqual({ top: 240, left: 540 });
  });

  it("is the inverse of foodIndexAt for every cell", () => {
    for (let index = 0; index < grid.columns * grid.rows; index++) {
      expect(foodIndexAt(foodPosition(index, grid, 60), grid, 60, 21)).toBe(
        index
      );
    }
  });
});

describe("collides", () => {
  const a = { top: 100, left: 100 };

  it("is true when the squares overlap", () => {
    expect(collides(a, a, 60)).toBe(true);
    expect(collides(a, { top: 159, left: 41 }, 60)).toBe(true);
  });

  it("is false when they only touch", () => {
    expect(collides(a, { top: 100, left: 160 }, 60)).toBe(false);
    expect(collides(a, { top: 40, left: 100 }, 60)).toBe(false);
  });

  it("needs an overlap on both axes", () => {
    expect(collides(a, { top: 100, left: 400 }, 60)).toBe(false);
    expect(collides(a, { top: 400, left: 100 }, 60)).toBe(false);
  });
});

describe("directionFromRoll", () => {
  it("splits [0, 1) evenly between the four directions", () => {
    expect(directionFromRoll(0)).toBe(DIRECTION.LEFT);
    expect(directionFromRoll(0.25)).toBe(DIRECTION.UP);
    expect(directionFromRoll(0.5)).toBe(DIRECTION.DOWN);
    expect(directionFromRoll(0.99)).toBe(DIRECTION.RIGHT);
  });

  it("tolerates out-of-range rolls", () => {
    expect(directionFromRoll(1)).toBe(DIRECTION.RIGHT);
    expect(directionFromRoll(-0.1)).toBe(DIRECTION.LEFT);
  });
});

describe("isOnCell", () => {
  it("is true only where both coordinates are on the grid", () => {
    expect(isOnCell({ top: 0, left: 0 }, 60)).toBe(true);
    expect(isOnCell({ top: 120, left: 60 }, 60)).toBe(true);
    expect(isOnCell({ top: 120, left: 90 }, 60)).toBe(false);
    expect(isOnCell({ top: 30, left: 60 }, 60)).toBe(false);
  });
});

describe("canTurn", () => {
  const between = { top: 0, left: 30 };

  it("allows any turn on a cell", () => {
    expect(canTurn({ top: 60, left: 60 }, DIRECTION.RIGHT, DIRECTION.UP, 60))
      .toBe(true);
  });

  it("refuses to leave the lane between two cells", () => {
    expect(canTurn(between, DIRECTION.RIGHT, DIRECTION.UP, 60)).toBe(false);
    expect(canTurn(between, DIRECTION.RIGHT, DIRECTION.DOWN, 60)).toBe(false);
  });

  it("allows reversing between two cells", () => {
    expect(canTurn(between, DIRECTION.RIGHT, DIRECTION.LEFT, 60)).toBe(true);
    expect(canTurn({ top: 30, left: 0 }, DIRECTION.UP, DIRECTION.DOWN, 60))
      .toBe(true);
  });
});
