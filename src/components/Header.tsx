import React from "react";
import colors from "../styles/Colors";
import styled from "styled-components";
import { useGameDispatch, useGameState } from "../context/GameContext";
import { formatClock, formatTime } from "../game/bestTimes";
import { GAME_STATUS } from "../types/gameStatus";
import { HEADER_HEIGHT } from "../game/config";
import {
  getBestTimeMs,
  getElapsedSeconds,
  getFoodAmount,
  getPoints,
} from "../game/reducer";

const Header = () => {
  const state = useGameState();
  const points = getPoints(state);
  const foodAmount = getFoodAmount(state);
  const timeElapsed = getElapsedSeconds(state);
  const bestTimeMs = getBestTimeMs(state);
  const dispatch = useGameDispatch();
  const canPause = state.status === GAME_STATUS.IN_PROGRESS;

  const progress = foodAmount > 0 ? (points / foodAmount) * 100 : 0;

  return (
    <StyledHeader>
      <div className="bar">
        <h1 className="title">PACMAN</h1>
        {canPause && (
          <button
            className="pause"
            aria-label="Pause"
            onClick={() => dispatch({ type: "PAUSE" })}
          >
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
        )}
        <dl className="stats">
          <div className="stat">
            <dt>Score</dt>
            <dd>
              {points} / {foodAmount}
            </dd>
          </div>
          <div className="stat">
            <dt>Time</dt>
            <dd>{formatClock(timeElapsed)}</dd>
          </div>
          {bestTimeMs !== undefined && (
            <div className="stat best">
              <dt>Best</dt>
              <dd>{formatTime(bestTimeMs)}</dd>
            </div>
          )}
        </dl>
      </div>
      <div
        className="progress"
        role="progressbar"
        aria-label="Food eaten"
        aria-valuemin={0}
        aria-valuemax={foodAmount}
        aria-valuenow={points}
      >
        <div style={{ width: `${progress}%` }} />
      </div>
    </StyledHeader>
  );
};

const PROGRESS_HEIGHT = 4;

const StyledHeader = styled.header`
  height: ${HEADER_HEIGHT}px;
  flex: none;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, ${colors.surfaceRaised}, ${colors.surface});
  color: ${colors.text};

  .bar {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    gap: clamp(10px, 2.5vw, 24px);
    padding: 0 clamp(12px, 3vw, 28px);
  }

  .title {
    margin: 0;
    font-size: clamp(22px, 5.5vw, 44px);
    font-weight: 800;
    letter-spacing: 0.14em;
    line-height: 1;
    color: ${colors.accent};
  }

  .pause {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    width: 44px;
    height: 44px;
    padding: 0;
    border-radius: 12px;
    border: 1px ${colors.border} solid;
    background-color: rgba(255, 255, 255, 0.04);
    cursor: pointer;
    transition: background-color 0.15s ease, border-color 0.15s ease;

    span {
      width: 5px;
      height: 16px;
      border-radius: 2px;
      background-color: ${colors.text};
    }

    :hover {
      background-color: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.3);
    }

    :focus-visible {
      outline: 2px ${colors.accent} solid;
      outline-offset: 2px;
    }
  }

  .stats {
    margin: 0 0 0 auto;
    display: flex;
    gap: clamp(14px, 3.5vw, 40px);
    text-align: right;
  }

  .stat dt {
    font-size: clamp(10px, 1.6vw, 12px);
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: ${colors.textMuted};
  }

  .stat dd {
    margin: 4px 0 0;
    font-size: clamp(17px, 3.6vw, 28px);
    font-weight: 700;
    line-height: 1;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  /* Narrow screens keep the two live numbers; the best time is still shown
     on the start and win screens. */
  @media (max-width: 520px) {
    .best {
      display: none;
    }
  }

  .progress {
    flex: none;
    height: ${PROGRESS_HEIGHT}px;
    background-color: rgba(255, 255, 255, 0.08);

    div {
      height: 100%;
      background-color: ${colors.accent};
      transition: width 0.15s linear;
    }
  }
`;

export default Header;
