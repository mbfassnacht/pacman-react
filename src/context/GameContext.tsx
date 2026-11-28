import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  Dispatch,
  ReactNode,
} from "react";
import { loadBestTimes, saveBestTimes } from "../game/bestTimes";
import { HEADER_HEIGHT, SCENE_BORDER, TICK_MS } from "../game/config";
import { Bounds, fitGrid } from "../game/logic";
import {
  GameAction,
  GameState,
  createGame,
  gameReducer,
} from "../game/reducer";
import { useInterval } from "../hooks/useInterval";
import { DIFFICULTY } from "../types/difficulty";
import { DIRECTION, Direction } from "../types/direction";
import { GAME_STATUS } from "../types/gameStatus";

const GameStateContext = createContext<GameState | null>(null);
const GameDispatchContext = createContext<Dispatch<GameAction> | null>(null);

export function useGameState(): GameState {
  const state = useContext(GameStateContext);
  if (state === null) {
    throw new Error("useGameState must be used inside a GameProvider");
  }
  return state;
}

export function useGameDispatch(): Dispatch<GameAction> {
  const dispatch = useContext(GameDispatchContext);
  if (dispatch === null) {
    throw new Error("useGameDispatch must be used inside a GameProvider");
  }
  return dispatch;
}

// Screen area in px that is currently available to the board.
export function measureViewport(): Bounds {
  return {
    width: window.innerWidth - SCENE_BORDER,
    height: window.innerHeight - SCENE_BORDER - HEADER_HEIGHT,
  };
}

const DIRECTION_BY_KEY: Record<string, Direction> = {
  arrowleft: DIRECTION.LEFT,
  arrowup: DIRECTION.UP,
  arrowright: DIRECTION.RIGHT,
  arrowdown: DIRECTION.DOWN,
  a: DIRECTION.LEFT,
  w: DIRECTION.UP,
  d: DIRECTION.RIGHT,
  s: DIRECTION.DOWN,
};

const PAUSE_KEYS = [" ", "p", "escape"];

type Props = {
  children: ReactNode;
};

export function GameProvider({ children }: Props) {
  const [state, dispatch] = useReducer(gameReducer, undefined, () =>
    createGame(
      fitGrid(measureViewport()),
      DIFFICULTY.MEDIUM,
      GAME_STATUS.READY,
      loadBestTimes()
    )
  );
  const { status, bestTimes } = state;
  const ghostCount = state.ghosts.length;

  // The single game loop: every moving piece advances on the same tick.
  useInterval(
    () =>
      dispatch({
        type: "TICK",
        rolls: Array.from({ length: ghostCount }, () => Math.random()),
      }),
    status === GAME_STATUS.IN_PROGRESS ? TICK_MS : null
  );

  useEffect(() => {
    saveBestTimes(bestTimes);
  }, [bestTimes]);

  useEffect(() => {
    const isRunning = status === GAME_STATUS.IN_PROGRESS;
    // Outside a running game the keys belong to the menus (e.g. the
    // difficulty select), so they are left alone.
    if (!isRunning && status !== GAME_STATUS.PAUSED) {
      return;
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      const key = e.key.toLowerCase();
      const direction = DIRECTION_BY_KEY[key];

      if (PAUSE_KEYS.includes(key)) {
        e.preventDefault();
        if (!e.repeat) {
          dispatch({ type: "TOGGLE_PAUSE" });
        }
      } else if (direction && isRunning) {
        // Stop the arrow keys from scrolling the page.
        e.preventDefault();
        dispatch({ type: "SET_DIRECTION", direction });
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [status]);

  // Don't let the game run on while the tab is in the background.
  useEffect(() => {
    function handleVisibilityChange() {
      if (document.hidden) {
        dispatch({ type: "PAUSE" });
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  return (
    <GameDispatchContext.Provider value={dispatch}>
      <GameStateContext.Provider value={state}>
        {children}
      </GameStateContext.Provider>
    </GameDispatchContext.Provider>
  );
}
