"use client";

import { useMuscleParts } from "@/hooks/use-analytics";
import { diffDateOnlyDays } from "@/lib/date";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import {
  dayCoverage,
  MUSCLE_PART_CONFIG,
  PART_OVERDUE_DAYS,
  type MusclePart,
} from "@/lib/muscle-parts";
import { plural } from "@/lib/plural";
import { cn } from "@/lib/utils";
import type { ExerciseLogWithDetails } from "@/types";

/**
 * A card below the day's exercises with a row per muscle group: planned and
 * completed sets for each part of it. A part the day misses says when it was
 * last trained, stands out once overdue, and opens the exercises that train it.
 */
export function MuscleCoverage({
  logs,
  date,
  isToday,
  onPickPart,
}: {
  logs: ExerciseLogWithDetails[];
  date: string;
  isToday: boolean;
  onPickPart: (part: MusclePart) => void;
}) {
  const { data: lastDates } = useMuscleParts(date);
  const coverage = dayCoverage(logs);
  if (coverage.length === 0) return null;

  return (
    <section aria-label="Muscle coverage" className="bg-card rounded-xl px-4 py-3">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">Muscles</h3>
        <span className="text-[10px] text-muted-foreground">
          {isToday ? "sets today" : "sets this day"}
        </span>
      </div>
      {coverage.map(({ group, parts }) => {
        const config = MUSCLE_GROUP_CONFIG[group];
        return (
          <div key={group} className="grid grid-cols-[4.5rem_repeat(3,minmax(0,1fr))] gap-x-2 text-xs">
            <span className={cn("py-2 font-medium", config.color)}>{config.label}</span>
            {parts.map(({ part, sets, covered }) => {
              const { label, fullLabel } = MUSCLE_PART_CONFIG[part];
              if (covered) {
                return (
                  <div key={part} className="min-h-11 py-2">
                    <div className="truncate text-muted-foreground">{label}</div>
                    <div className="tabular-nums font-semibold">{sets}</div>
                  </div>
                );
              }
              const lastDate = lastDates?.get(part);
              const days = lastDate ? diffDateOnlyDays(lastDate, date) : null;
              // Until the dates load, "never" would be a guess.
              const overdue = !!lastDates && (days == null || days > PART_OVERDUE_DAYS);
              const when = isToday ? "ago" : "before";
              return (
                <button
                  key={part}
                  type="button"
                  onClick={() => onPickPart(part)}
                  aria-label={`${fullLabel}: not in this workout${
                    !lastDates
                      ? ""
                      : days == null
                        ? ", never trained"
                        : `, last trained ${plural(days, "day")} ${when}`
                  }. Add an exercise`}
                  className="flex min-h-11 flex-col items-start rounded py-2 text-left focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span className="max-w-full truncate text-muted-foreground">{label}</span>
                  <span
                    className={cn(
                      "tabular-nums",
                      overdue ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {!lastDates ? "0" : days == null ? "never" : `${days}d ${when}`}
                  </span>
                </button>
              );
            })}
          </div>
        );
      })}
    </section>
  );
}
