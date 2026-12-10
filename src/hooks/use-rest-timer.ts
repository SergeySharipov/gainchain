"use client";

import { useCallback, useEffect, useState } from "react";
import { TIMINGS } from "@/constants";

const DURATION_KEY = "gainchain-rest-duration";
const TIMER_KEY = "gainchain-rest-timer";
export const REST_DURATIONS = [0, 60, 90, 120, 180] as const;
const DEFAULT_DURATION = 90;

function readDuration(): number {
  try {
    const n = Number(localStorage.getItem(DURATION_KEY));
    if (REST_DURATIONS.includes(n as (typeof REST_DURATIONS)[number]) && localStorage.getItem(DURATION_KEY) !== null) {
      return n;
    }
  } catch {
    // Storage unavailable: use default.
  }
  return DEFAULT_DURATION;
}

/**
 * Countdown rest timer. Tracks an absolute end timestamp so it stays
 * accurate when the tab is backgrounded. A duration of 0 disables it.
 */
export function useRestTimer() {
  const [duration, setDurationState] = useState(DEFAULT_DURATION);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [total, setTotal] = useState(DEFAULT_DURATION);
  const [now, setNow] = useState(() => Date.now());

  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Read after mount to avoid a hydration mismatch with localStorage.
    /* eslint-disable react-hooks/set-state-in-effect */
    setDurationState(readDuration());
    // Restore a timer that was running before a refresh.
    try {
      const saved = JSON.parse(localStorage.getItem(TIMER_KEY) ?? "null");
      if (
        saved &&
        typeof saved.endsAt === "number" &&
        typeof saved.total === "number" &&
        saved.endsAt > Date.now()
      ) {
        setNow(Date.now());
        setTotal(saved.total);
        setEndsAt(saved.endsAt);
      }
    } catch {
      // Ignore unreadable saved timer.
    }
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Persist the running timer so a refresh doesn't lose it.
  useEffect(() => {
    if (!hydrated) return;
    try {
      if (endsAt == null) localStorage.removeItem(TIMER_KEY);
      else localStorage.setItem(TIMER_KEY, JSON.stringify({ endsAt, total }));
    } catch {
      // Storage unavailable: timer just won't survive a refresh.
    }
  }, [hydrated, endsAt, total]);

  const running = endsAt != null;

  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, TIMINGS.TIMER_INTERVAL_MS / 4);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [running]);

  const remaining = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
  const finished = running && remaining === 0;

  // Auto-dismiss shortly after hitting zero.
  useEffect(() => {
    if (!finished) return;
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate?.([200, 100, 200]);
    }
    const id = setTimeout(() => setEndsAt(null), 4000);
    return () => clearTimeout(id);
  }, [finished]);

  const start = useCallback(() => {
    if (duration <= 0) return;
    const t = Date.now();
    setNow(t);
    setTotal(duration);
    setEndsAt(t + duration * 1000);
  }, [duration]);

  const adjust = useCallback((deltaSec: number) => {
    setEndsAt((e) => (e == null ? e : e + deltaSec * 1000));
    setTotal((t) => Math.max(1, t + deltaSec));
  }, []);

  const stop = useCallback(() => setEndsAt(null), []);

  const setDuration = useCallback((sec: number) => {
    setDurationState(sec);
    if (sec === 0) setEndsAt(null);
    try {
      localStorage.setItem(DURATION_KEY, String(sec));
    } catch {
      // Preference just won't persist.
    }
  }, []);

  return { duration, setDuration, running, remaining, total, finished, start, adjust, stop };
}
