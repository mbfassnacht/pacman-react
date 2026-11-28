import { useEffect, useState } from "react";
import { measureViewport } from "../context/GameContext";
import { Bounds } from "../game/logic";

// Screen area available to the board, kept up to date as the window resizes.
export function useViewport(): Bounds {
  const [viewport, setViewport] = useState<Bounds>(measureViewport);

  useEffect(() => {
    function handleResize() {
      setViewport(measureViewport());
    }

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return viewport;
}
