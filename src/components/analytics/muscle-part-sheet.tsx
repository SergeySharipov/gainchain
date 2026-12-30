"use client";

import { LoadError, loadFailed } from "@/components/layout/load-error";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { ANALYTICS } from "@/constants";
import { useMusclePartHistory } from "@/hooks/use-analytics";
import { diffDateOnlyDays, formatDateOnly, localDateString } from "@/lib/date";
import { MUSCLE_PART_CONFIG, type MusclePart } from "@/lib/muscle-parts";
import { plural } from "@/lib/plural";

function formatDay(date: string, today: string) {
  return formatDateOnly(date, {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(date.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
  });
}

function PartHistory({ part }: { part: MusclePart }) {
  const query = useMusclePartHistory(part);
  const today = localDateString();

  if (loadFailed(query)) {
    return <LoadError title="Couldn't load these days" onRetry={() => query.refetch()} className="py-8" />;
  }
  if (!query.data) {
    return (
      <div role="status" aria-label="Loading days" className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full rounded-lg" />
        ))}
      </div>
    );
  }
  if (query.data.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No exercise aimed at this part yet.
      </p>
    );
  }

  return (
    <>
      <ul className="divide-y divide-white/[0.05]">
        {query.data.map(({ date, exercises }) => {
          const days = diffDateOnlyDays(date, today);
          return (
            <li key={date} className="space-y-1 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium">{formatDay(date, today)}</span>
                <span className="tabular-nums text-xs text-muted-foreground">
                  {days === 0 ? "today" : `${days}d ago`}
                </span>
              </div>
              {exercises.map((exercise) => (
                <div
                  key={exercise.id}
                  className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground"
                >
                  <span>{exercise.name}</span>
                  <span className="shrink-0 tabular-nums">{plural(exercise.sets, "set")}</span>
                </div>
              ))}
            </li>
          );
        })}
      </ul>
      {query.data.length === ANALYTICS.PART_HISTORY_DAYS && (
        <p className="pt-2 text-center text-[10px] text-muted-foreground">
          The last {ANALYTICS.PART_HISTORY_DAYS} days you trained it
        </p>
      )}
    </>
  );
}

/** The days one muscle part was trained, and the exercises that did it. */
export function MusclePartSheet({
  part,
  open,
  onOpenChange,
}: {
  part: MusclePart;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[70vh]">
        <SheetHeader>
          <SheetTitle className="text-foreground">{MUSCLE_PART_CONFIG[part].fullLabel}</SheetTitle>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          <PartHistory part={part} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
