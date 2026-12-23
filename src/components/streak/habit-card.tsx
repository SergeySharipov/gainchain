"use client";

import Link from "next/link";
import { AlertTriangle, ChevronRight, Flame, Zap } from "lucide-react";
import { WeekTracker } from "@/components/streak/week-tracker";
import { useProfile } from "@/hooks/use-profile";
import { useStreak, type StreakData } from "@/hooks/use-streak";
import { formatDateOnly, parseDateOnlyUTC, utcDateString } from "@/lib/date";
import {
  breakStatus,
  isWeeklyTarget,
  nextWeekStart,
  suggestedWeeklyTarget,
  weekProgress,
  weekStartOf,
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
  value: number | null;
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
          type="button"
          role="radio"
          aria-checked={n === value}
          onClick={() => onPick(n)}
          className={cn(
            "h-9 flex-1 rounded-lg border text-sm font-semibold tabular-nums transition-colors",
            n === value
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border text-muted-foreground hover:border-primary/50",
          )}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

/** While resting: when the next workout is due, as "next by Sunday", "next by tomorrow" or "train today". */
function nextWorkoutBy(status: BreakStatus, today: string): string | undefined {
  if (status.kind !== "resting") return undefined;
  if (status.daysLeft === 0) return "train today";
  if (status.daysLeft === 1) return "next by tomorrow";
  const todayIdx = parseDateOnlyUTC(today).getUTCDay();
  return `next by ${WEEKDAYS[(todayIdx + status.daysLeft) % 7]}`;
}

function BreakLine({ status }: { status: BreakStatus }) {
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
    case "resting":
      // When the next workout is due goes on the progress line, under the week.
      return (
        <h2 className="text-lg font-semibold">
          {status.restDays === 0 ? "Trained yesterday" : `${plural(status.restDays, "rest day")} so far`}
        </h2>
      );
    case "due":
      return (
        <div className="flex items-start gap-2 rounded-lg bg-primary/10 px-3 py-2 text-primary">
          <Zap className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <div className="text-sm font-semibold">{plural(status.restDays, "rest day")}: today&apos;s the day</div>
            <div className="text-xs opacity-80">A longer break now and then is fine. Don&apos;t make it two.</div>
          </div>
        </div>
      );
    case "overdue":
      return (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-destructive">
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
 * This week's checks and how they stand against the goal (or a plain count
 * without one). `next`, when given, says when the next workout is due and
 * takes the place of the days left in the week.
 */
export function WeekProgressBlock({
  today,
  gymDayDates,
  target,
  next,
}: {
  today: string;
  gymDayDates: string[];
  target: number | null;
  next?: string;
}) {
  const todayIdx = parseDateOnlyUTC(today).getUTCDay();
  const days = weekGymDays(gymDayDates, today);
  let line: string;
  if (target == null) {
    const n = days.filter(Boolean).length;
    line = n === 0 ? "No workouts yet this week" : `${plural(n, "workout")} this week`;
    if (next) line += ` · ${next}`;
  } else {
    const week = weekProgress(gymDayDates, today, target);
    line =
      week.remaining === 0
        ? "Weekly goal met. Nice."
        : !week.reachable
          ? `${week.done} of ${target} this week. Out of reach now, so just keep moving.`
          : `${week.done} of ${target} this week · ${next ?? `${plural(week.daysLeft, "day")} left`}`;
  }
  return (
    <div className="space-y-2">
      <WeekTracker weekDays={days} todayIndex={todayIdx} />
      <p className="text-center text-xs text-muted-foreground">{line}</p>
    </div>
  );
}

/** "Nov 29–Dec 5", or "Dec 6–12" within one month. */
function weekRange(weekStart: string): string {
  const saturday = parseDateOnlyUTC(weekStart);
  saturday.setUTCDate(saturday.getUTCDate() + 6);
  const end = utcDateString(saturday);
  const sameMonth = end.slice(0, 7) === weekStart.slice(0, 7);
  return `${formatDateOnly(weekStart, { month: "short", day: "numeric" })}–${formatDateOnly(
    end,
    sameMonth ? { day: "numeric" } : { month: "short", day: "numeric" },
  )}`;
}

/** After last week missed the goal and took the month's pause: a quiet note, not an alarm. */
function PauseNote({ streak, today }: { streak: StreakData; today: string }) {
  const paused = streak.lastPausedWeek;
  if (paused == null || nextWeekStart(paused) !== weekStartOf(today)) return null;
  const left = streak.pauseUsedThisMonth ? 0 : 1;
  return (
    <p className="text-xs text-muted-foreground">
      Missed {weekRange(paused)} — pause used, {left} left this month.
    </p>
  );
}

/** Weeks in a row the goal was met. */
export function StreakLine({ streak }: { streak: number }) {
  return (
    <span className="flex items-center gap-1.5">
      <Flame className={cn("h-3.5 w-3.5", streak > 0 ? "text-primary" : "")} />
      {streak > 0 ? `${plural(streak, "week")} in a row on goal` : "Hit your goal this week to start a streak"}
    </span>
  );
}

/** The weekly goal, linking to Profile where it is set, and weeks in a row on it when there are any. */
function GoalBadge({ target, streak }: { target: number | null; streak: number }) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      {streak > 0 && (
        <span className="flex items-center gap-0.5 text-sm font-semibold tabular-nums text-primary">
          <Flame className="h-4 w-4" aria-hidden />
          {streak}
          <span className="sr-only"> {streak === 1 ? "week" : "weeks"} in a row on goal</span>
        </span>
      )}
      <Link
        href="/profile"
        className="flex min-h-8 items-center gap-1 rounded-full border border-primary/30 bg-primary/10 py-1 pr-2 pl-3 text-xs font-medium text-primary transition-colors hover:bg-primary/20 active:bg-primary/20"
        aria-label={
          target != null
            ? `Weekly goal: ${target} days. Change in Profile`
            : "Set a weekly goal in Profile to track streaks"
        }
      >
        {target != null ? `${target}×/week` : "Set a goal"}
        <ChevronRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

/**
 * The habit part of an empty day: how long the current break is, this week's
 * progress against the weekly goal, and weeks in a row on goal. The goal is
 * set in Profile; until it is, breaks are judged by the user's usual rhythm
 * and the card points there.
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
  const { data: streak } = useStreak();
  const saved = profile?.settings?.weeklyTarget;
  const target = isWeeklyTarget(saved) ? saved : null;
  // A goal changed this week counts from Sunday, so until then the week is
  // judged by the old one, as the streak and the summary do.
  const weekGoal = streak?.weeklyGoal ?? target;
  const status = breakStatus(daysSinceLast, weekGoal ?? suggestedWeeklyTarget(typicalGapDays));

  const alert = status.kind === "due" || status.kind === "overdue";
  // The server knows the goal history; until it answers, today's goal is close.
  const streakWeeks =
    target == null ? 0 : (streak?.currentStreak ?? weekStreak(gymDayDates, today, target));

  return (
    <section aria-label="Training habit" className="bg-card space-y-3 rounded-xl p-4">
      {alert && <BreakLine status={status} />}
      <div
        className={cn(
          "flex justify-between gap-3",
          status.kind === "first" || status.kind === "trained-today" ? "items-start" : "items-center",
        )}
      >
        {alert ? (
          <h2 className="text-sm font-semibold text-muted-foreground">This week</h2>
        ) : (
          <BreakLine status={status} />
        )}
        {profile && <GoalBadge target={target} streak={streakWeeks} />}
      </div>
      <WeekProgressBlock
        today={today}
        gymDayDates={gymDayDates}
        target={weekGoal}
        next={nextWorkoutBy(status, today)}
      />
      {target != null && weekGoal !== target && (
        <p className="text-center text-xs text-muted-foreground">
          Your new goal of {target} starts Sunday.
        </p>
      )}
      {streak && <PauseNote streak={streak} today={today} />}
    </section>
  );
}
