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

/** This week's checks and how they stand against the goal (or a plain count without one). */
export function WeekProgressBlock({
  today,
  gymDayDates,
  target,
}: {
  today: string;
  gymDayDates: string[];
  target: number | null;
}) {
  const todayIdx = parseDateOnlyUTC(today).getUTCDay();
  const days = weekGymDays(gymDayDates, today);
  let line: string;
  if (target == null) {
    const n = days.filter(Boolean).length;
    line = n === 0 ? "No workouts yet this week" : `${plural(n, "workout")} this week`;
  } else {
    const week = weekProgress(gymDayDates, today, target);
    line =
      week.remaining === 0
        ? "Weekly goal met. Nice."
        : !week.reachable
          ? `${week.done} of ${target} this week. Out of reach now, so just keep moving.`
          : `${week.done} of ${target} this week. ${week.remaining} more to go, ${plural(week.daysLeft, "day")} left.`;
  }
  return (
    <div className="space-y-2">
      <WeekTracker weekDays={days} todayIndex={todayIdx} />
      <p className="text-center text-xs text-muted-foreground">{line}</p>
    </div>
  );
}

/** Level badge and progress to the next one: "Lv 12 · 40 / 85 XP". */
export function LevelBar({ streak }: { streak: StreakData }) {
  const { level, xpIntoLevel, xpForNextLevel } = streak;
  const pct = xpForNextLevel == null ? 100 : Math.round((xpIntoLevel / xpForNextLevel) * 100);
  return (
    <div className="flex items-center gap-2.5 text-xs">
      <span className="shrink-0 rounded-md bg-cyan/15 px-1.5 py-0.5 font-semibold tabular-nums text-cyan">
        Lv {level}
      </span>
      <div
        role="progressbar"
        aria-label={xpForNextLevel == null ? "Top level reached" : `XP to level ${level + 1}`}
        aria-valuemin={0}
        aria-valuemax={xpForNextLevel ?? xpIntoLevel}
        aria-valuenow={xpIntoLevel}
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]"
      >
        <div className="h-full rounded-full bg-cyan transition-[width]" style={{ width: `${pct}%` }} />
      </div>
      <span className="shrink-0 tabular-nums text-muted-foreground">
        {xpForNextLevel == null ? "Top level" : `${xpIntoLevel} / ${xpForNextLevel} XP`}
      </span>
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
      <Flame className={cn("h-3.5 w-3.5", streak > 0 ? "text-amber-400" : "")} />
      {streak > 0 ? `${plural(streak, "week")} in a row on goal` : "Hit your goal this week to start a streak"}
    </span>
  );
}

/**
 * The habit part of an empty day: how long the current break is, this week's
 * progress against the weekly goal, the level, and weeks in a row on goal. The goal is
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
  const status = breakStatus(daysSinceLast, target ?? suggestedWeeklyTarget(typicalGapDays));

  return (
    <section aria-label="Training habit" className="glass space-y-4 rounded-xl p-4">
      <BreakLine status={status} today={today} />
      <WeekProgressBlock today={today} gymDayDates={gymDayDates} target={target} />
      {streak && (
        <div className="space-y-2">
          <LevelBar streak={streak} />
          <PauseNote streak={streak} today={today} />
        </div>
      )}

      {profile && (
        <div className="flex items-center justify-between gap-2 border-t border-glass-border pt-3 text-xs text-muted-foreground">
          {target != null ? (
            <>
              {/* The server knows the goal history; until it answers, today's goal is close. */}
              <StreakLine streak={streak?.currentStreak ?? weekStreak(gymDayDates, today, target)} />
              <Link href="/profile" className="flex shrink-0 items-center gap-1 hover:text-cyan" aria-label={`Weekly goal: ${target} days. Change in Profile`}>
                {target}×/week
                <ChevronRight className="h-3 w-3" />
              </Link>
            </>
          ) : (
            <Link href="/profile" className="flex w-full items-center justify-between hover:text-cyan">
              <span>Set a weekly goal in Profile to track streaks</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
