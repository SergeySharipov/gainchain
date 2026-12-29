"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TIMINGS } from "@/constants";
import { adjustedRestDuration, DEFAULT_REST_DURATION, parseRestDuration } from "@/lib/rest-duration";

const DURATION_KEY = "gainchain-rest-duration";
const TIMER_KEY = "gainchain-rest-timer";
// A rest that ended longer ago than this isn't restored after a reload.
const RESTORE_FINISHED_MS = 10 * 60 * 1000;

function readDuration(): number {
  try {
    return parseRestDuration(localStorage.getItem(DURATION_KEY));
  } catch {
    // Storage unavailable: use default.
    return DEFAULT_REST_DURATION;
  }
}

/**
 * Countdown rest timer. Tracks an absolute end timestamp so it stays
 * accurate when the tab is backgrounded. Once finished it stays at zero until
 * stopped or restarted. A duration of 0 disables it.
 */
export function useRestTimer() {
  const [duration, setDurationState] = useState(DEFAULT_REST_DURATION);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [total, setTotal] = useState(DEFAULT_REST_DURATION);
  const [now, setNow] = useState(() => Date.now());

  const [hydrated, setHydrated] = useState(false);
  const skipVibrate = useRef(false);

  useEffect(() => {
    // Read after mount to avoid a hydration mismatch with localStorage.
    /* eslint-disable react-hooks/set-state-in-effect */
    setDurationState(readDuration());
    // Restore the timer after a refresh or a visit to another screen.
    try {
      const saved = JSON.parse(localStorage.getItem(TIMER_KEY) ?? "null");
      if (
        saved &&
        typeof saved.endsAt === "number" &&
        typeof saved.total === "number" &&
        saved.endsAt > Date.now() - RESTORE_FINISHED_MS
      ) {
        // Already over: show it at zero without buzzing again.
        skipVibrate.current = saved.endsAt <= Date.now();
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
  const remaining = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
  const finished = running && remaining === 0;
  const ticking = running && !finished;

  useEffect(() => {
    if (!ticking) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, TIMINGS.TIMER_INTERVAL_MS / 4);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [ticking]);

  useEffect(() => {
    if (!finished) return;
    if (skipVibrate.current) {
      skipVibrate.current = false;
      return;
    }
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate?.([200, 100, 200]);
    }
  }, [finished]);

  const start = useCallback(() => {
    if (duration <= 0) return;
    const t = Date.now();
    setNow(t);
    setTotal(duration);
    setEndsAt(t + duration * 1000);
  }, [duration]);

  const setDuration = useCallback((sec: number) => {
    setDurationState(sec);
    if (sec === 0) setEndsAt(null);
    try {
      localStorage.setItem(DURATION_KEY, String(sec));
    } catch {
      // Preference just won't persist.
    }
  }, []);

  /** Adds or takes off time now, and for the rests after this one. */
  const adjust = useCallback(
    (deltaSec: number) => {
      if (endsAt == null) return;
      const t = Date.now();
      if (endsAt <= t) {
        // Already at zero: extra time counts from now, not from when it ended.
        if (deltaSec <= 0) return;
        setTotal(deltaSec);
        setEndsAt(t + deltaSec * 1000);
      } else {
        const next = adjustedRestDuration({ duration, total, remainingMs: endsAt - t, deltaSec });
        if (next !== duration) setDuration(next);
        setTotal(Math.max(1, total + deltaSec));
        setEndsAt(endsAt + deltaSec * 1000);
      }
      setNow(t);
    },
    [endsAt, duration, total, setDuration],
  );

  const stop = useCallback(() => setEndsAt(null), []);

  return { duration, setDuration, running, remaining, total, finished, start, adjust, stop };
}
