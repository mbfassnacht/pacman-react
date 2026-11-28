import { useRef, TouchEvent } from "react";
import { SWIPE_THRESHOLD_PX } from "../game/config";
import { directionFromSwipe } from "../game/logic";
import { Direction } from "../types/direction";

// Touch handlers that report a direction as soon as a finger has travelled far
// enough. The origin then resets, so one continuous drag can steer repeatedly.
export function useSwipe(onSwipe: (direction: Direction) => void) {
  const origin = useRef<{ x: number; y: number } | null>(null);

  function onTouchStart(e: TouchEvent) {
    const touch = e.touches[0];
    origin.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  }

  function onTouchMove(e: TouchEvent) {
    const touch = e.touches[0];
    if (!touch || !origin.current) {
      return;
    }
    const direction = directionFromSwipe(
      touch.clientX - origin.current.x,
      touch.clientY - origin.current.y,
      SWIPE_THRESHOLD_PX
    );

    if (direction) {
      origin.current = { x: touch.clientX, y: touch.clientY };
      onSwipe(direction);
    }
  }

  function onTouchEnd() {
    origin.current = null;
  }

  return { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: onTouchEnd };
}
