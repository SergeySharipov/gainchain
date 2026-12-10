"use client";

import { cn } from "@/lib/utils";

const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

/** Sunday-to-Saturday checks; `todayIndex` (0 = Sunday) gets the ring when not yet logged. */
export function WeekTracker({ weekDays, todayIndex }: { weekDays: boolean[]; todayIndex: number }) {
  const today = todayIndex;

  return (
    <div className="flex justify-between gap-1 px-2">
      {DAY_LABELS.map((label, i) => {
        const isLogged = weekDays[i];
        const isToday = i === today;

        return (
          <div key={i} className="flex flex-col items-center gap-1.5">
            <span className="text-[10px] text-muted-foreground font-medium">
              {label}
            </span>
            <div
              className={cn(
                "w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all",
                isLogged && "bg-cyan text-navy",
                !isLogged && isToday && "border-2 border-cyan pulse-ring",
                !isLogged && !isToday && "border border-glass-border text-muted-foreground"
              )}
            >
              {isLogged ? "✓" : ""}
            </div>
          </div>
        );
      })}
    </div>
  );
}
