"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { MusclePartSheet } from "@/components/analytics/muscle-part-sheet";
import { useMuscleParts, type ProgressData } from "@/hooks/use-analytics";
import { diffDateOnlyDays, localDateString } from "@/lib/date";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import {
  MUSCLE_PART_CONFIG,
  partsOfGroup,
  type MusclePart,
} from "@/lib/muscle-parts";
import { cn } from "@/lib/utils";
import type { MuscleGroup } from "@/types";

// Main groups that always get a row, so skipping one stands out.
const CORE_MUSCLE_GROUPS: MuscleGroup[] = ["CHEST", "BACK", "LEGS", "SHOULDERS", "BICEPS", "TRICEPS"];

/** null when it has been long enough to be a gap. */
function recencyClass(days: number) {
  if (days <= 4) return "text-success";
  if (days <= 7) return "text-muted-foreground";
  return null;
}

/** A name, a bar of its share of the most-trained row, sets and when it was last trained. */
function MuscleRow({
  label,
  sets,
  max,
  daysSince,
  barClass,
  labelClass,
  flagGaps = true,
}: {
  label: string;
  sets: number;
  max: number;
  /** null when never trained, undefined while that isn't known. */
  daysSince: number | null | undefined;
  barClass: string;
  labelClass?: string;
  /** Show no sets, or a long time since, in red. */
  flagGaps?: boolean;
}) {
  const gapClass = flagGaps ? "text-destructive" : "text-muted-foreground";

  return (
    <>
      <span className={cn("w-20 shrink-0 truncate", labelClass)}>{label}</span>
      <div className="flex-1 h-2 rounded-full bg-white/[0.06] overflow-hidden">
        <div
          className={cn("h-full rounded-full", barClass)}
          style={{ width: `${(sets / max) * 100}%` }}
        />
      </div>
      <span
        className={cn(
          "w-8 shrink-0 text-right tabular-nums",
          sets === 0 ? gapClass : "text-muted-foreground",
        )}
      >
        {sets}
      </span>
      <span
        className={cn(
          "w-14 shrink-0 text-right tabular-nums",
          daysSince == null ? "text-muted-foreground" : (recencyClass(daysSince) ?? gapClass),
        )}
      >
        {daysSince === undefined
          ? ""
          : daysSince === null
            ? "never"
            : daysSince === 0
              ? "today"
              : `${daysSince}d ago`}
      </span>
    </>
  );
}

/**
 * One row per muscle: sets this period (bar) and when it was last trained.
 * Main groups always show, so a skipped one stands out at zero; other groups
 * show only when trained this period. A group with parts opens to show the same
 * for each part, and a part opens the days it was trained.
 */
export function MuscleBalance({
  muscleSets,
  partSets,
  recency,
}: {
  muscleSets: ProgressData["muscleSets"];
  partSets: ProgressData["partSets"];
  recency: { muscleGroup: string; daysSince: number }[];
}) {
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [selectedPart, setSelectedPart] = useState<MusclePart | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const { data: partDates } = useMuscleParts();

  const setsBy = new Map(muscleSets.map((m) => [m.muscleGroup, m.sets]));
  const partSetsBy = new Map(partSets?.map((p) => [p.part, p.sets]));
  const daysBy = new Map(recency.map((r) => [r.muscleGroup, r.daysSince]));
  const groups = [...new Set<string>([...CORE_MUSCLE_GROUPS, ...setsBy.keys()])];
  const rows = groups
    .map((group) => ({ group, sets: setsBy.get(group) ?? 0, daysSince: daysBy.get(group) ?? null }))
    .sort(
      (a, b) =>
        b.sets - a.sets ||
        (a.daysSince ?? Infinity) - (b.daysSince ?? Infinity),
    );
  // A part can have more sets than any group: other groups' exercises count for it too.
  const max = Math.max(1, ...rows.map((r) => r.sets), ...partSetsBy.values());
  const today = localDateString();

  function partDaysSince(part: MusclePart) {
    if (!partDates) return undefined;
    const lastDate = partDates.get(part);
    return lastDate ? diffDateOnlyDays(lastDate, today) : null;
  }

  return (
    <div className="bg-card rounded-xl px-4 py-2 text-xs">
      {rows.map(({ group, sets, daysSince }) => {
        const config = MUSCLE_GROUP_CONFIG[group as MuscleGroup];
        const barClass = config?.bgColor ?? "bg-primary";
        // An old cached response has no part sets, and zeros would be wrong.
        const parts = partSets ? partsOfGroup(group as MuscleGroup) : [];
        const row = (
          <MuscleRow
            label={config?.label ?? group}
            sets={sets}
            max={max}
            daysSince={daysSince}
            barClass={barClass}
          />
        );
        if (parts.length === 0) {
          return (
            <div key={group} className="flex min-h-9 items-center gap-3">
              {row}
              <span className="w-4 shrink-0" />
            </div>
          );
        }

        const open = openGroup === group;
        return (
          <div key={group}>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenGroup(open ? null : group)}
              className="flex min-h-9 w-full items-center gap-3 rounded text-left focus-visible:outline-2 focus-visible:outline-primary"
            >
              {row}
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                  open && "rotate-180",
                )}
                aria-hidden
              />
            </button>
            {open && (
              <div className="pb-2">
                {parts.map((part) => (
                  <button
                    key={part}
                    type="button"
                    onClick={() => {
                      setSelectedPart(part);
                      setSheetOpen(true);
                    }}
                    className="flex min-h-11 w-full items-center gap-3 rounded text-left focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <MuscleRow
                      label={MUSCLE_PART_CONFIG[part].label}
                      labelClass="pl-3 text-muted-foreground"
                      sets={partSetsBy.get(part) ?? 0}
                      max={max}
                      daysSince={partDaysSince(part)}
                      barClass={cn(barClass, "opacity-60")}
                      // Any chest exercise works most of the chest, so an angle
                      // left out isn't a muscle left out.
                      flagGaps={group !== "CHEST"}
                    />
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </button>
                ))}
                <p className="pl-3 text-[10px] text-muted-foreground">
                  By what each exercise emphasizes. A set can count for several parts,
                  even in another group.
                </p>
              </div>
            )}
          </div>
        );
      })}

      {selectedPart && (
        <MusclePartSheet
          key={selectedPart}
          part={selectedPart}
          open={sheetOpen}
          onOpenChange={setSheetOpen}
        />
      )}
    </div>
  );
}
