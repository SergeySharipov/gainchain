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
 * One line per muscle group in the day's workout: planned and completed sets
 * for each part of it. A part the day misses says when it was last trained,
 * stands out once overdue, and opens the exercises that train it.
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
    <section aria-label="Muscle coverage" className="px-4 pb-2 text-xs">
      {coverage.map(({ group, parts }) => {
        const config = MUSCLE_GROUP_CONFIG[group];
        return (
          <div key={group} className="flex items-baseline gap-2">
            <span className={cn("w-16 shrink-0 font-semibold", config.color)}>{config.label}</span>
            <div className="flex min-w-0 flex-1 flex-wrap gap-x-3">
              {parts.map(({ part, sets, covered }) => {
                const { label, fullLabel } = MUSCLE_PART_CONFIG[part];
                if (covered) {
                  return (
                    <span key={part} className="py-1.5 text-muted-foreground">
                      {label} <span className="tabular-nums text-foreground">{sets}</span>
                    </span>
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
                    className={cn(
                      "rounded py-1.5 text-left hover:underline focus-visible:outline-2 focus-visible:outline-primary",
                      overdue ? "font-medium text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {label} <span className="tabular-nums">0</span>
                    {lastDates && (
                      <span className="tabular-nums">
                        {" · "}
                        {days == null ? "never" : `${days}d ${when}`}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
}
