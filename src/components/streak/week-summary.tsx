"use client";

import { Flame } from "lucide-react";
import { useStreak } from "@/hooks/use-streak";
import { formatDateOnly } from "@/lib/date";
import { nextWorkoutBy } from "@/lib/habit";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * "2 of 4 this week · 5-week streak" on a day that already has exercises, where
 * the habit card isn't shown. Nothing until the streak loads or a weekly goal is
 * set (the habit card and Profile ask for one).
 */
export function WeekLine() {
  const { data: streak } = useStreak();
  if (!streak || streak.weeklyGoal == null) return null;

  return (
    <p className="px-4 pb-1 text-center font-mono text-xs tabular-nums text-muted-foreground">
      {streak.meetsWeeklyGoal ? "Weekly goal met" : `${streak.daysThisWeek} of ${streak.weeklyGoal} this week`}
      {streak.currentStreak > 0 && (
        <>
          {" · "}
          <span className="inline-flex items-center gap-1 align-middle text-amber-400">
            <Flame className="h-3 w-3" aria-hidden />
            {plural(streak.currentStreak, "week")}
          </span>
        </>
      )}
    </p>
  );
}

/**
 * What finishing a workout did for the habit: where the week stands against the
 * goal, the streak, and (for today's workout) the day to train again by.
 */
export function WeekDone({ today, isToday }: { today: string; isToday: boolean }) {
  const { data: streak } = useStreak();
  if (!streak || streak.weeklyGoal == null) return null;

  const { daysThisWeek, weeklyGoal, meetsWeeklyGoal, currentStreak } = streak;
  const left = weeklyGoal - daysThisWeek;
  const headline = meetsWeeklyGoal
    ? "Weekly goal met"
    : `${daysThisWeek} of ${weeklyGoal} this week`;
  const detail = meetsWeeklyGoal
    ? daysThisWeek > weeklyGoal
      ? "Extra credit this week."
      : "Nice work."
    : `${plural(left, "more workout")} to go.`;
  const by =
    isToday && !meetsWeeklyGoal
      ? formatDateOnly(nextWorkoutBy(today, weeklyGoal), { weekday: "long" })
      : null;

  return (
    <section aria-label="Weekly goal" className="glass space-y-1 rounded-xl px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold">{headline}</h3>
        {currentStreak > 0 && (
          <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-amber-400">
            <Flame className="h-3.5 w-3.5" aria-hidden />
            {plural(currentStreak, "week")} in a row
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {detail}
        {by && <> Train again by {by} to stay on rhythm.</>}
      </p>
    </section>
  );
}
