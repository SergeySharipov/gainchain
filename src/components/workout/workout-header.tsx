"use client";

import { useState, useEffect } from "react";
import { Timer, Calendar, Brain } from "lucide-react";
import { Button } from "@/components/ui/button";
import { localDateString } from "@/lib/date";
import { TIMINGS } from "@/constants";

const TIMER_KEY = "gainchain-workout-timer";

type TimerState = { accumulatedMs: number; startedAt: number | null };

function readTimer(): TimerState {
  try {
    const raw = localStorage.getItem(TIMER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed.accumulatedMs === "number") return parsed;
    }
  } catch {
    // Storage unavailable or corrupt: start fresh.
  }
  return { accumulatedMs: 0, startedAt: null };
}

function writeTimer(state: TimerState) {
  try {
    localStorage.setItem(TIMER_KEY, JSON.stringify(state));
  } catch {
    // Timer still works for this visit.
  }
}

export function WorkoutHeader({
  onCalendarClick,
  onAiFeedbackClick,
  viewDate,
}: {
  onCalendarClick?: () => void;
  onAiFeedbackClick?: () => void;
  viewDate?: string;
}) {
  const [timer, setTimer] = useState<TimerState>(readTimer);
  const [now, setNow] = useState(() => Date.now());
  const timerRunning = timer.startedAt != null;
  const elapsed = Math.floor(
    (timer.accumulatedMs + (timer.startedAt ? now - timer.startedAt : 0)) / 1000,
  );

  const toggleTimer = () => {
    const t = Date.now();
    const next: TimerState = timer.startedAt
      ? { accumulatedMs: timer.accumulatedMs + (t - timer.startedAt), startedAt: null }
      : { accumulatedMs: timer.accumulatedMs, startedAt: t };
    setNow(t);
    setTimer(next);
    writeTimer(next);
  };

  const todayStr = localDateString();
  const isToday = !viewDate || viewDate === todayStr;
  const displayDate = viewDate ? new Date(viewDate + "T12:00:00") : new Date();
  const dateStr = displayDate.toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  useEffect(() => {
    if (!timerRunning) return;
    const tick = () => setNow(Date.now());
    const interval = setInterval(tick, TIMINGS.TIMER_INTERVAL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [timerRunning]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <header className="flex items-center justify-between px-4 py-3">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">{dateStr}</span>
        {isToday && (
          <span className="bg-cyan/20 text-cyan text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
            Today
          </span>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className={timerRunning ? "text-cyan" : "text-muted-foreground"}
          aria-label={timerRunning ? "Stop workout timer" : "Start workout timer"}
          aria-pressed={timerRunning}
          onClick={toggleTimer}
        >
          <Timer className="h-5 w-5" />
        </Button>
        {timerRunning && (
          <span className="font-mono text-xs text-cyan">
            {formatTime(elapsed)}
          </span>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground"
          aria-label="AI feedback"
          onClick={onAiFeedbackClick}
        >
          <Brain className="h-5 w-5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground"
          aria-label="Choose date"
          onClick={onCalendarClick}
        >
          <Calendar className="h-5 w-5" />
        </Button>
      </div>
    </header>
  );
}
