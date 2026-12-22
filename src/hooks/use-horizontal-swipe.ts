"use client";

import { useRef, type TouchEvent } from "react";

const MIN_DISTANCE_PX = 70;

/** Touch handlers that call `onSwipe` for a mostly sideways one-finger swipe. */
export function useHorizontalSwipe(onSwipe: (direction: "left" | "right") => void) {
  const startRef = useRef<{ x: number; y: number } | null>(null);

  function onTouchStart(e: TouchEvent) {
    const t = e.touches[0];
    startRef.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
  }

  function onTouchEnd(e: TouchEvent) {
    const start = startRef.current;
    startRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < MIN_DISTANCE_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    onSwipe(dx < 0 ? "left" : "right");
  }

  return { onTouchStart, onTouchEnd };
}
