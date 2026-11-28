import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import App from "./App";

const score = () => screen.getByText(/\d+ \/ \d+/).textContent;
const play = () =>
  fireEvent.click(screen.getByRole("button", { name: /play!/i }));
const advance = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });
const resizeTo = (width: number, height: number) =>
  act(() => {
    Object.assign(window, { innerWidth: width, innerHeight: height });
    window.dispatchEvent(new Event("resize"));
  });

beforeEach(() => {
  jest.useFakeTimers();
  window.localStorage.clear();
  Object.assign(window, { innerWidth: 1024, innerHeight: 768 });
});

afterEach(() => {
  jest.useRealTimers();
});

test("renders the start screen", () => {
  render(<App />);
  expect(screen.getByText(/set difficulty/i)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /play!/i })).toBeInTheDocument();
});

test("starts the game and scores while the loop runs", () => {
  render(<App />);
  const initialScore = score();

  play();
  expect(screen.queryByText(/set difficulty/i)).not.toBeInTheDocument();

  // Two ticks carry the player onto the next food.
  advance(200);
  expect(score()).not.toBe(initialScore);
});

test("space pauses and resumes the game", () => {
  render(<App />);
  play();
  advance(200);
  const scoreWhenPaused = score();

  fireEvent.keyDown(document, { key: " " });
  expect(screen.getByText("Paused")).toBeInTheDocument();
  advance(1000);
  expect(score()).toBe(scoreWhenPaused);

  fireEvent.keyDown(document, { key: " " });
  expect(screen.queryByText("Paused")).not.toBeInTheDocument();
  advance(200);
  expect(score()).not.toBe(scoreWhenPaused);
});

test("the header button pauses and the overlay resumes", () => {
  render(<App />);
  expect(screen.queryByRole("button", { name: "Pause" })).toBeNull();

  play();
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  expect(screen.getByText("Paused")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Resume" })).toHaveFocus();

  fireEvent.click(screen.getByRole("button", { name: "Resume" }));
  expect(screen.queryByText("Paused")).not.toBeInTheDocument();
});

test("WASD steers the player", () => {
  render(<App />);
  play();

  // Down the first column instead of along the first row: after four ticks
  // the player has eaten the two foods below the start.
  fireEvent.keyDown(document, { key: "s" });
  advance(400);
  expect(score()).toMatch(/^3 \//);
});

test("a swipe steers the player", () => {
  render(<App />);
  play();
  const scene = screen.getByTestId("scene");

  fireEvent.touchStart(scene, { touches: [{ clientX: 100, clientY: 100 }] });
  fireEvent.touchMove(scene, { touches: [{ clientX: 105, clientY: 160 }] });
  advance(400);
  expect(score()).toMatch(/^3 \//);
});

test("leaves the keys to the menu before the game starts", () => {
  render(<App />);
  const notPrevented = fireEvent.keyDown(document, { key: "ArrowDown" });
  expect(notPrevented).toBe(true);

  play();
  const prevented = !fireEvent.keyDown(document, { key: "ArrowDown" });
  expect(prevented).toBe(true);
});

test("scales the board to keep fitting a resized window", () => {
  render(<App />);
  const board = screen.getByTestId("board");
  expect(board.style.transform).toBe("scale(1)");
  expect(board.style.width).toBe("960px");

  // The 960 x 600 board has to fit in 500 - 20 = 480px of width.
  resizeTo(500, 768);
  expect(board.style.transform).toBe("scale(0.5)");
  expect(board.style.width).toBe("960px");
  expect(screen.getByTestId("board-frame").style.width).toBe("480px");
});

test("sizes the board for a phone", () => {
  Object.assign(window, { innerWidth: 375, innerHeight: 667 });
  render(<App />);
  // 8 x 12 cells of 60 logical units.
  expect(screen.getByTestId("board").style.width).toBe("480px");
  expect(score()).toBe("1 / 96");
});

test("shows a saved best time for the current board", () => {
  window.localStorage.setItem(
    "pacman-react:best-times",
    JSON.stringify({ "medium:16x10": 42300 })
  );
  render(<App />);
  expect(screen.getAllByText(/42\.3s/).length).toBeGreaterThan(0);

  fireEvent.click(screen.getByRole("radio", { name: "Easy" }));
  expect(screen.queryByText(/42\.3s/)).toBeNull();
});
