"use client";

import { useState, useEffect } from "react";
import { Menu, Timer, Calendar, Brain } from "lucide-react";
import { Button } from "@/components/ui/button";
import { localDateString } from "@/lib/utils";
import { TIMINGS } from "@/constants";

export function WorkoutHeader({
  onCalendarClick,
  onAiFeedbackClick,
  viewDate,
}: {
  onCalendarClick?: () => void;
  onAiFeedbackClick?: () => void;
  viewDate?: string;
}) {
  const [elapsed, setElapsed] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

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
    const interval = setInterval(() => {
      setElapsed((e) => e + 1);
    }, TIMINGS.TIMER_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [timerRunning]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <header className="flex items-center justify-between px-4 py-3">
      <Button variant="ghost" size="icon" className="text-muted-foreground">
        <Menu className="h-5 w-5" />
      </Button>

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
          onClick={() => setTimerRunning(!timerRunning)}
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
          onClick={onAiFeedbackClick}
        >
          <Brain className="h-5 w-5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground"
          onClick={onCalendarClick}
        >
          <Calendar className="h-5 w-5" />
        </Button>
      </div>
    </header>
  );
}
