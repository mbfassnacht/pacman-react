import { DIFFICULTY } from "../types/difficulty";
import {
  bestTimeKey,
  formatClock,
  formatTime,
  loadBestTimes,
  recordTime,
  saveBestTimes,
} from "./bestTimes";

const fakeStorage = (initial: string | null = null) => {
  let value = initial;
  return {
    getItem: () => value,
    setItem: (_key: string, next: string) => {
      value = next;
    },
  };
};

describe("bestTimeKey", () => {
  it("separates difficulties and board sizes", () => {
    const grid = { columns: 10, rows: 8 };
    expect(bestTimeKey(DIFFICULTY.EASY, grid)).toBe("easy:10x8");
    expect(bestTimeKey(DIFFICULTY.EASY, grid)).not.toBe(
      bestTimeKey(DIFFICULTY.MEDIUM, grid)
    );
    expect(bestTimeKey(DIFFICULTY.EASY, grid)).not.toBe(
      bestTimeKey(DIFFICULTY.EASY, { columns: 8, rows: 10 })
    );
  });
});

describe("recordTime", () => {
  it("stores the first time", () => {
    expect(recordTime({}, "a", 5000)).toEqual({ a: 5000 });
  });

  it("stores a faster time without touching the others", () => {
    const before = { a: 5000, b: 100 };
    expect(recordTime(before, "a", 4000)).toEqual({ a: 4000, b: 100 });
    expect(before).toEqual({ a: 5000, b: 100 });
  });

  it("returns the same object for a slower or equal time", () => {
    const before = { a: 5000 };
    expect(recordTime(before, "a", 6000)).toBe(before);
    expect(recordTime(before, "a", 5000)).toBe(before);
  });
});

describe("formatTime", () => {
  it("shows seconds with one decimal", () => {
    expect(formatTime(0)).toBe("0.0s");
    expect(formatTime(42300)).toBe("42.3s");
  });
});

describe("formatClock", () => {
  it("shows minutes and zero-padded seconds", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(7)).toBe("0:07");
    expect(formatClock(75)).toBe("1:15");
    expect(formatClock(600)).toBe("10:00");
  });
});

describe("loading and saving", () => {
  it("round-trips through storage", () => {
    const storage = fakeStorage();
    saveBestTimes({ "easy:10x8": 12300 }, storage);
    expect(loadBestTimes(storage)).toEqual({ "easy:10x8": 12300 });
  });

  it("starts empty when nothing is stored", () => {
    expect(loadBestTimes(fakeStorage())).toEqual({});
  });

  it.each(["not json", "null", "42", '"text"'])(
    "starts empty when the stored value is %s",
    (stored) => {
      expect(loadBestTimes(fakeStorage(stored))).toEqual({});
    }
  );

  it("drops entries that are not valid times", () => {
    const stored = JSON.stringify({ ok: 1000, text: "fast", negative: -1, nil: null });
    expect(loadBestTimes(fakeStorage(stored))).toEqual({ ok: 1000 });
  });

  it("does not throw when storage is unavailable", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(loadBestTimes(broken)).toEqual({});
    expect(() => saveBestTimes({ a: 1 }, broken)).not.toThrow();
  });
});
