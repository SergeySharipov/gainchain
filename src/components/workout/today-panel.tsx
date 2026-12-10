"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, ListPlus, Ruler, Trophy } from "lucide-react";
import { HabitCard } from "@/components/streak/habit-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGoals } from "@/hooks/use-goals";
import { useMeasurements } from "@/hooks/use-measurements";
import { useNextWorkout } from "@/hooks/use-next-workout";
import { useMomentum } from "@/hooks/use-streak";
import { formatDateOnly } from "@/lib/date";
import { formatSpan, goalName, withUnit } from "@/lib/goal-progress";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import { closestGoal, staleMeasurementDays } from "@/lib/today";

/**
 * What an empty today shows instead of a blank page: how the user's training
 * habit is going, the past workout whose muscles are most overdue (added in one
 * tap), the goal they're closest to, and a nudge when body measurements are stale.
 */
export function TodayPanel({
  today,
  onAdd,
}: {
  today: string;
  onAdd: (exerciseIds: string[]) => Promise<void>;
}) {
  const momentumQuery = useMomentum();
  const { data: next } = useNextWorkout(today);
  const { data: goals } = useGoals();
  const { data: measurements } = useMeasurements();
  const [adding, setAdding] = useState(false);

  const momentum = momentumQuery.data;
  const goal = goals ? closestGoal(goals, today) : null;
  const measuredDaysAgo = measurements ? staleMeasurementDays(measurements, today) : null;

  const handleAdd = async () => {
    if (!next) return;
    setAdding(true);
    try {
      await onAdd(next.exercises.map((e) => e.id));
    } catch {
      // The mutation cache shows the error toast.
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-3 pt-2">
      {/* Without the history, "first workout" and an empty week would be wrong, so show nothing. */}
      {momentumQuery.isPending ? (
        <Skeleton className="h-44 w-full rounded-xl bg-white/[0.05]" />
      ) : momentum ? (
        <HabitCard
          today={today}
          gymDayDates={momentum.gymDayDates}
          daysSinceLast={momentum.daysSinceLast}
          typicalGapDays={momentum.typicalGapDays}
        />
      ) : null}

      {next && next.exercises.length > 0 && (
        <section aria-label="Suggested workout" className="glass rounded-xl p-4">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold">Up next</h3>
            <span className="text-xs text-muted-foreground">
              Most overdue · last done {formatDateOnly(next.date, { weekday: "short", month: "short", day: "numeric" })}
            </span>
          </div>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {[...new Set(next.exercises.map((e) => e.muscleGroup))].map((g) => {
              const c = MUSCLE_GROUP_CONFIG[g];
              return (
                <span
                  key={g}
                  className={`${c.color} rounded-full border border-current/25 bg-current/10 px-2.5 py-0.5 text-[11px] font-semibold`}
                >
                  {c.label}
                </span>
              );
            })}
          </div>
          <p className="mb-3 line-clamp-2 text-xs text-muted-foreground">
            {next.exercises.map((e) => e.name).join(" · ")}
          </p>
          <Button
            variant="outline"
            className="w-full border-cyan/40 text-cyan hover:bg-cyan/10"
            disabled={adding}
            onClick={handleAdd}
          >
            <ListPlus className="mr-1.5 h-4 w-4" />
            Add these {next.exercises.length}{" "}
            {next.exercises.length === 1 ? "exercise" : "exercises"}
          </Button>
        </section>
      )}

      {goal && (
        <Link
          href="/goals"
          aria-label={`Goal: ${goalName(goal.goal)}, ${Math.round(goal.pct)}% done`}
          className="glass flex items-center gap-3 rounded-xl p-4"
        >
          <Trophy className="h-5 w-5 shrink-0 text-amber-400" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="truncate text-sm font-medium">{goalName(goal.goal)}</div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full rounded-full bg-cyan" style={{ width: `${goal.pct}%` }} />
            </div>
            <div className="font-mono text-xs tabular-nums text-muted-foreground">
              {withUnit(goal.goal.currentValue!, goal.goal)} of {withUnit(goal.goal.targetValue, goal.goal)}
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>
      )}

      {measuredDaysAgo != null && (
        <Link href="/measurements" className="glass flex items-center gap-3 rounded-xl p-4">
          <Ruler className="h-5 w-5 shrink-0 text-cyan" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium">Time for a body check-in</div>
            <div className="text-xs text-muted-foreground">
              Last measured {formatSpan(measuredDaysAgo)} ago
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>
      )}
    </div>
  );
}
