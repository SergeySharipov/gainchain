"use client";

import { cn } from "@/lib/utils";

const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * Sunday-to-Saturday circles: each shows its day's letter until trained, then
 * a check. `todayIndex` (0 = Sunday) gets the ring when not yet logged. Where
 * seven don't fit at full size, they shrink and stay round.
 */
export function WeekTracker({ weekDays, todayIndex }: { weekDays: boolean[]; todayIndex: number }) {
  return (
    <ol aria-label="This week" className="flex items-center justify-between gap-1 px-2">
      {DAY_LETTERS.map((letter, i) => {
        const isLogged = weekDays[i];
        const isToday = i === todayIndex;

        return (
          <li
            key={i}
            aria-label={`${DAY_NAMES[i]}${isToday ? ", today" : ""}${isLogged ? ", trained" : ""}`}
            className={cn(
              "flex aspect-square w-9 min-w-0 items-center justify-center rounded-full text-xs transition-all",
              isLogged && "bg-primary font-bold text-primary-foreground",
              !isLogged && isToday && "border-2 border-primary font-semibold text-primary",
              !isLogged && !isToday && "border border-border font-medium text-muted-foreground",
            )}
          >
            <span aria-hidden>{isLogged ? "✓" : letter}</span>
          </li>
        );
      })}
    </ol>
  );
}
