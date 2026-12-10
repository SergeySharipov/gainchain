"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, ListPlus, Trophy, Zap } from "lucide-react";
import { WeekTracker } from "@/components/streak/week-tracker";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGoals } from "@/hooks/use-goals";
import { useNextWorkout } from "@/hooks/use-next-workout";
import { useMomentum } from "@/hooks/use-streak";
import { formatDateOnly } from "@/lib/date";
import { goalName, withUnit } from "@/lib/goal-progress";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import { closestGoal, momentumOf, weekGymDays, type Momentum } from "@/lib/today";

function daysLabel(days: number) {
  return days === 1 ? "yesterday" : `${days} days ago`;
}

function MomentumLine({ momentum }: { momentum: Momentum }) {
  if (momentum.kind === "first") {
    return (
      <div>
        <h2 className="text-lg font-semibold">Your first workout starts here</h2>
        <p className="text-sm text-muted-foreground">
          Log a few sets and your progress shows up from day one.
        </p>
      </div>
    );
  }
  if (momentum.kind === "trained-today") {
    return (
      <div>
        <h2 className="text-lg font-semibold">Gym day recorded</h2>
        <p className="text-sm text-muted-foreground">
          Add what you did to track your progress.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <div>
        <h2 className="text-lg font-semibold">
          Last workout {daysLabel(momentum.days)}
        </h2>
        {momentum.typicalGapDays != null && !momentum.due && (
          <p className="text-sm text-muted-foreground">
            You usually train every {momentum.typicalGapDays}{" "}
            {momentum.typicalGapDays === 1 ? "day" : "days"}.
          </p>
        )}
      </div>
      {momentum.due && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-400/20 bg-amber-400/5 px-3 py-2 text-xs text-amber-400">
          <Zap className="h-3.5 w-3.5 shrink-0" />
          <span>
            You usually train every {momentum.typicalGapDays}{" "}
            {momentum.typicalGapDays === 1 ? "day" : "days"}. Today&apos;s a good day.
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * What an empty today shows instead of a blank page: how the user's week is
 * going, the past workout whose muscles are most overdue, to add in one tap, and the goal they're closest to.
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
  const [adding, setAdding] = useState(false);

  const momentum = momentumQuery.data;
  const week = weekGymDays(momentum?.gymDayDates ?? [], today);
  const weekCount = week.filter(Boolean).length;
  const goal = goals ? closestGoal(goals, today) : null;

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
        <section className="glass space-y-4 rounded-xl p-4">
          <MomentumLine momentum={momentumOf(momentum.daysSinceLast, momentum.typicalGapDays)} />
          <div className="space-y-2">
            <WeekTracker weekDays={week} />
            <p className="text-center text-xs text-muted-foreground">
              {weekCount === 0
                ? "No workouts yet this week"
                : `${weekCount} ${weekCount === 1 ? "workout" : "workouts"} this week`}
            </p>
          </div>
        </section>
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
    </div>
  );
}
