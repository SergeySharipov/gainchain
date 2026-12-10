"use client";

import { useState } from "react";
import { AlertTriangle, Flame, Pencil, Zap } from "lucide-react";
import { WeekTracker } from "@/components/streak/week-tracker";
import { useProfile, useUpdateProfile } from "@/hooks/use-profile";
import { parseDateOnlyUTC } from "@/lib/date";
import {
  breakStatus,
  isWeeklyTarget,
  suggestedWeeklyTarget,
  weekProgress,
  weekStreak,
  WEEKLY_TARGET_MAX,
  WEEKLY_TARGET_MIN,
  type BreakStatus,
} from "@/lib/habit";
import { weekGymDays } from "@/lib/today";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function TargetPicker({
  value,
  onPick,
}: {
  value: number;
  onPick: (target: number) => void;
}) {
  const options = Array.from(
    { length: WEEKLY_TARGET_MAX - WEEKLY_TARGET_MIN + 1 },
    (_, i) => WEEKLY_TARGET_MIN + i,
  );
  return (
    <div role="radiogroup" aria-label="Workouts per week" className="flex justify-between gap-1">
      {options.map((n) => (
        <button
          key={n}
          role="radio"
          aria-checked={n === value}
          onClick={() => onPick(n)}
          className={cn(
            "h-9 flex-1 rounded-lg border text-sm font-semibold tabular-nums transition-colors",
            n === value
              ? "border-cyan bg-cyan text-navy"
              : "border-glass-border text-muted-foreground hover:border-cyan/50",
          )}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

function BreakLine({ status, today }: { status: BreakStatus; today: string }) {
  switch (status.kind) {
    case "first":
      return (
        <div>
          <h2 className="text-lg font-semibold">Your first workout starts here</h2>
          <p className="text-sm text-muted-foreground">Log a few sets and your progress shows up from day one.</p>
        </div>
      );
    case "trained-today":
      return (
        <div>
          <h2 className="text-lg font-semibold">Gym day recorded</h2>
          <p className="text-sm text-muted-foreground">Add what you did to track your progress.</p>
        </div>
      );
    case "resting": {
      const todayIdx = parseDateOnlyUTC(today).getUTCDay();
      const trainBy = WEEKDAYS[(todayIdx + status.daysLeft) % 7];
      return (
        <div>
          <h2 className="text-lg font-semibold">
            {status.restDays === 0 ? "Trained yesterday" : `${plural(status.restDays, "rest day")} so far`}
          </h2>
          <p className="text-sm text-muted-foreground">
            {status.daysLeft === 0
              ? "Train today to keep your rhythm."
              : `On track. Next workout by ${status.daysLeft === 1 ? "tomorrow" : trainBy}.`}
          </p>
        </div>
      );
    }
    case "due":
      return (
        <div className="flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-400/5 px-3 py-2 text-amber-400">
          <Zap className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <div className="text-sm font-semibold">{plural(status.restDays, "rest day")}: today&apos;s the day</div>
            <div className="text-xs opacity-80">A longer break now and then is fine. Don&apos;t make it two.</div>
          </div>
        </div>
      );
    case "overdue":
      return (
        <div className="flex items-start gap-2 rounded-lg border border-red-400/25 bg-red-400/5 px-3 py-2 text-red-400">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <div className="text-sm font-semibold">{plural(status.restDays, "day")} off: that&apos;s a long break</div>
            <div className="text-xs opacity-80">Even a short session today gets the habit back.</div>
          </div>
        </div>
      );
  }
}

/**
 * The habit part of an empty day: how long the current break is against the
 * user's weekly goal, this week's progress, and weeks in a row the goal was met.
 */
export function HabitCard({
  today,
  gymDayDates,
  daysSinceLast,
  typicalGapDays,
}: {
  today: string;
  gymDayDates: string[];
  daysSinceLast: number | null;
  typicalGapDays: number | null;
}) {
  const { data: profile } = useProfile();
  const updateProfile = useUpdateProfile();
  const [editing, setEditing] = useState(false);

  const saved = profile?.settings?.weeklyTarget;
  const hasTarget = isWeeklyTarget(saved);
  const target = hasTarget ? saved : suggestedWeeklyTarget(typicalGapDays);

  const pick = (n: number) => {
    updateProfile.mutate({ settings: { ...profile?.settings, weeklyTarget: n } });
    setEditing(false);
  };

  const status = breakStatus(daysSinceLast, target);
  const week = weekProgress(gymDayDates, today, target);
  const streak = weekStreak(gymDayDates, today, target);
  const todayIdx = parseDateOnlyUTC(today).getUTCDay();

  const weekLine =
    week.remaining === 0
      ? "Weekly goal met. Nice."
      : !week.reachable
        ? `${week.done} of ${target} this week. Out of reach now, so just keep moving.`
        : `${week.done} of ${target} this week. ${week.remaining} more to go, ${plural(week.daysLeft, "day")} left.`;

  return (
    <section aria-label="Training habit" className="glass space-y-4 rounded-xl p-4">
      <BreakLine status={status} today={today} />

      <div className="space-y-2">
        <WeekTracker weekDays={weekGymDays(gymDayDates, today)} todayIndex={todayIdx} />
        <p className="text-center text-xs text-muted-foreground">{weekLine}</p>
      </div>

      {(editing || (profile && !hasTarget)) ? (
        <div className="space-y-2 border-t border-glass-border pt-3">
          <div className="text-xs text-muted-foreground">
            {hasTarget ? "Workouts per week" : "How many days a week do you want to train?"}
          </div>
          <TargetPicker value={target} onPick={pick} />
        </div>
      ) : (
        <div className="flex items-center justify-between border-t border-glass-border pt-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Flame className={cn("h-3.5 w-3.5", streak > 0 ? "text-amber-400" : "")} />
            {streak > 0
              ? `${plural(streak, "week")} in a row on goal`
              : "Hit your goal this week to start a streak"}
          </span>
          <button
            onClick={() => setEditing(true)}
            className="flex items-center gap-1 hover:text-cyan"
            aria-label={`Weekly goal: ${target} days. Change`}
          >
            {target}×/week
            <Pencil className="h-3 w-3" />
          </button>
        </div>
      )}
    </section>
  );
}
