import React from "react";
import Pacman from "./Pacman";
import Ghost from "./Ghost";
import Food from "./Food";
import styled, { keyframes } from "styled-components";
import colors from "../styles/Colors";
import {
  measureViewport,
  useGameDispatch,
  useGameState,
} from "../context/GameContext";
import { formatTime } from "../game/bestTimes";
import { CELL_SIZE, SCENE_BORDER } from "../game/config";
import { fitGrid, foodPosition, scaleToFit } from "../game/logic";
import {
  getBestTimeMs,
  getElapsedMs,
  getFoodAmount,
  getPoints,
} from "../game/reducer";
import { useSwipe } from "../hooks/useSwipe";
import { useViewport } from "../hooks/useViewport";
import { GAME_STATUS } from "../types/gameStatus";
import { DIFFICULTY, Difficulty } from "../types/difficulty";

const DIFFICULTY_OPTIONS: { value: Difficulty; label: string }[] = [
  { value: DIFFICULTY.EASY, label: "Easy" },
  { value: DIFFICULTY.MEDIUM, label: "Medium" },
  { value: DIFFICULTY.ADVANCED, label: "Advanced" },
];

const Scene = () => {
  const state = useGameState();
  const dispatch = useGameDispatch();
  const viewport = useViewport();
  const { status, difficulty, grid, bounds, player, ghosts, eatenFood } = state;
  const isOver = status === GAME_STATUS.WON || status === GAME_STATUS.LOST;
  const isRunning = status === GAME_STATUS.IN_PROGRESS;
  const bestTimeMs = getBestTimeMs(state);

  // The board keeps its logical size and is scaled as a whole, so it always
  // fits the window, also when that is resized mid-game.
  const scale = scaleToFit(bounds, viewport);

  const startGame = () =>
    dispatch({ type: "START", grid: fitGrid(measureViewport()) });

  const swipeHandlers = useSwipe((direction) => {
    if (isRunning) {
      dispatch({ type: "SET_DIRECTION", direction });
    }
  });

  const foods = [];
  for (let index = 0; index < getFoodAmount(state); index++) {
    if (!eatenFood.has(index)) {
      const { top, left } = foodPosition(index, grid, CELL_SIZE);
      foods.push(<Food key={index} top={top} left={left} />);
    }
  }

  return (
    <StyledScene data-testid="scene" {...swipeHandlers}>
      <BoardFrame
        data-testid="board-frame"
        style={{ width: bounds.width * scale, height: bounds.height * scale }}
      >
        <Board
          data-testid="board"
          style={{
            width: bounds.width,
            height: bounds.height,
            transform: `scale(${scale})`,
          }}
        >
          {foods}
          <Pacman
            position={player.position}
            direction={player.direction}
            isAlive={status !== GAME_STATUS.LOST}
            isMoving={isRunning}
          />
          {ghosts.map((ghost) => (
            <Ghost
              key={ghost.id}
              position={ghost.position}
              color={ghost.color}
              isDead={isOver}
            />
          ))}
        </Board>
      </BoardFrame>
      {status === GAME_STATUS.WON && (
        <Overlay>
          <Dialog role="dialog" aria-label="You won">
            <Title tone="success">Board cleared!</Title>
            <Summary>
              <div>
                <dt>Time</dt>
                <dd>{formatTime(getElapsedMs(state))}</dd>
              </div>
              {bestTimeMs !== undefined && (
                <div>
                  <dt>Best</dt>
                  <dd>{formatTime(bestTimeMs)}</dd>
                </div>
              )}
            </Summary>
            {state.isNewBest && <Badge>New best time!</Badge>}
            <StyledButton autoFocus onClick={startGame}>
              Play again
            </StyledButton>
          </Dialog>
        </Overlay>
      )}
      {status === GAME_STATUS.LOST && (
        <Overlay>
          <Dialog role="dialog" aria-label="Game over">
            <Title tone="danger">Game over</Title>
            <Text>
              You ate {getPoints(state)} of {getFoodAmount(state)}.
            </Text>
            <StyledButton autoFocus onClick={startGame}>
              Try again
            </StyledButton>
          </Dialog>
        </Overlay>
      )}
      {status === GAME_STATUS.PAUSED && (
        <Overlay>
          <Dialog role="dialog" aria-label="Paused">
            <Title>Paused</Title>
            <StyledButton
              autoFocus
              onClick={() => dispatch({ type: "TOGGLE_PAUSE" })}
            >
              Resume
            </StyledButton>
          </Dialog>
        </Overlay>
      )}
      {status === GAME_STATUS.READY && (
        <Overlay>
          <Dialog role="dialog" aria-label="New game">
            <Label id="difficulty-label">Set difficulty</Label>
            <Segmented role="radiogroup" aria-labelledby="difficulty-label">
              {DIFFICULTY_OPTIONS.map((option) => (
                <label key={option.value}>
                  <input
                    type="radio"
                    name="difficulty"
                    value={option.value}
                    checked={difficulty === option.value}
                    onChange={() =>
                      dispatch({
                        type: "SET_DIFFICULTY",
                        difficulty: option.value,
                      })
                    }
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </Segmented>
            <Controls>
              <div>
                <dt>Move</dt>
                <dd>
                  <kbd>&larr;</kbd>
                  <kbd>&uarr;</kbd>
                  <kbd>&darr;</kbd>
                  <kbd>&rarr;</kbd> or <kbd>W</kbd>
                  <kbd>A</kbd>
                  <kbd>S</kbd>
                  <kbd>D</kbd>
                </dd>
              </div>
              <div>
                <dt>Touch</dt>
                <dd>Swipe to steer</dd>
              </div>
              <div>
                <dt>Pause</dt>
                <dd>
                  <kbd>Space</kbd>
                </dd>
              </div>
              {bestTimeMs !== undefined && (
                <div>
                  <dt>Best</dt>
                  <dd>{formatTime(bestTimeMs)}</dd>
                </div>
              )}
            </Controls>
            <StyledButton onClick={startGame}>Play!</StyledButton>
          </Dialog>
        </Overlay>
      )}
    </StyledScene>
  );
};

const appear = keyframes`
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
`;

const fadeIn = keyframes`
  from {
    opacity: 0;
  }
`;

const StyledScene = styled.main`
  flex: 1;
  min-height: 0;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  /* Breathing room around the board; measureViewport accounts for it. */
  padding: ${SCENE_BORDER / 2}px;
  background-color: ${colors.background};
  /* Swipes steer the player instead of scrolling the page. */
  touch-action: none;
  user-select: none;
`;

const BoardFrame = styled.div`
  position: relative;
  flex: none;
  border-radius: 4px;
  background-color: ${colors.color1};
  box-shadow: 0 0 0 1px ${colors.border}, 0 12px 48px rgba(0, 0, 0, 0.5);
`;

const Board = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: 0 0;
`;

const Overlay = styled.div`
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background-color: rgba(6, 8, 22, 0.72);
  backdrop-filter: blur(6px);
  animation: ${fadeIn} 0.2s ease-out;
`;

const Dialog = styled.div`
  width: min(100%, 380px);
  max-height: 100%;
  overflow-y: auto;
  /* Let a tall dialog scroll on a short screen. */
  touch-action: pan-y;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  padding: clamp(20px, 5vw, 32px);
  text-align: center;
  color: ${colors.text};
  background-color: ${colors.surface};
  border: 1px ${colors.border} solid;
  border-radius: 18px;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55);
  animation: ${appear} 0.25s ease-out;
`;

type TitleProps = {
  tone?: "success" | "danger";
};

const Title = styled.h2<TitleProps>`
  margin: 0;
  font-size: clamp(26px, 6vw, 34px);
  font-weight: 800;
  line-height: 1.1;
  color: ${(props) =>
    props.tone ? colors[props.tone] : colors.text};
`;

const Label = styled.div`
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: ${colors.textMuted};
  margin-bottom: -8px;
`;

const Text = styled.p`
  margin: 0;
  font-size: 16px;
  color: ${colors.textMuted};
`;

const Badge = styled.div`
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 700;
  color: ${colors.onAccent};
  background-color: ${colors.accent};
`;

// Big numbers side by side, e.g. the time of a win next to the best time.
const Summary = styled.dl`
  margin: 0;
  display: flex;
  gap: 32px;

  dt {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: ${colors.textMuted};
  }

  dd {
    margin: 4px 0 0;
    font-size: 26px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
`;

// Label / value rows, e.g. the list of controls.
const Controls = styled.dl`
  margin: 0;
  width: 100%;
  font-size: 14px;
  border-top: 1px ${colors.border} solid;

  > div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 0;
    border-bottom: 1px ${colors.border} solid;
  }

  dt {
    color: ${colors.textMuted};
  }

  dd {
    margin: 0;
    text-align: right;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  kbd {
    display: inline-block;
    min-width: 22px;
    margin: 0 1px;
    padding: 2px 5px;
    font: inherit;
    font-size: 12px;
    font-weight: 600;
    text-align: center;
    color: ${colors.text};
    background-color: ${colors.surfaceRaised};
    border: 1px ${colors.border} solid;
    border-bottom-width: 2px;
    border-radius: 5px;
  }
`;

const Segmented = styled.div`
  display: flex;
  width: 100%;
  gap: 4px;
  padding: 4px;
  background-color: ${colors.background};
  border: 1px ${colors.border} solid;
  border-radius: 12px;

  label {
    flex: 1;
    position: relative;
  }

  /* The native radio stays in place, invisible, so keyboard and screen
     reader behaviour come for free. */
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  span {
    display: block;
    padding: 9px 6px;
    border-radius: 8px;
    font-size: 15px;
    font-weight: 600;
    color: ${colors.textMuted};
    transition: background-color 0.15s ease, color 0.15s ease;
  }

  label:hover span {
    color: ${colors.text};
  }

  input:checked + span {
    color: ${colors.onAccent};
    background-color: ${colors.accent};
  }

  input:focus-visible + span {
    outline: 2px ${colors.text} solid;
    outline-offset: 2px;
  }
`;

const StyledButton = styled.button`
  width: 100%;
  padding: 13px 24px;
  font-size: 17px;
  font-weight: 700;
  color: ${colors.onAccent};
  background-color: ${colors.accent};
  border: none;
  border-radius: 12px;
  cursor: pointer;
  transition: filter 0.15s ease, transform 0.05s ease;

  :hover {
    filter: brightness(1.08);
  }

  :active {
    transform: translateY(1px);
  }

  :focus-visible {
    outline: 2px ${colors.text} solid;
    outline-offset: 3px;
  }
`;

export default Scene;
