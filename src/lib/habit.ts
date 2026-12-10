import { diffDateOnlyDays, parseDateOnlyUTC, utcDateString } from "@/lib/date";

export const WEEKLY_TARGET_MIN = 1;
export const WEEKLY_TARGET_MAX = 7;

export function isWeeklyTarget(value: unknown): value is number {
  return (
    Number.isInteger(value) &&
    (value as number) >= WEEKLY_TARGET_MIN &&
    (value as number) <= WEEKLY_TARGET_MAX
  );
}

/** A starting weekly goal from the user's usual gap between workouts; 3 without one. */
export function suggestedWeeklyTarget(typicalGapDays: number | null): number {
  if (typicalGapDays == null || typicalGapDays <= 0) return 3;
  return Math.min(6, Math.max(1, Math.round(7 / typicalGapDays)));
}

/**
 * Rest days in a row that still keep the weekly goal: the gaps of a
 * `target`-a-week rhythm, at their longest. 3 a week allows 2 (Mon, Thu, Sat).
 */
export function restDaysAllowed(target: number): number {
  return Math.ceil(7 / target) - 1;
}

export type BreakStatus =
  | { kind: "first" }
  | { kind: "trained-today" }
  /** Resting within the goal's rhythm; `daysLeft` more rest days still fit. */
  | { kind: "resting"; restDays: number; daysLeft: number }
  /** One rest day past the rhythm: fine now and then, so today's the day. */
  | { kind: "due"; restDays: number }
  /** Two or more past it: the break is getting long. */
  | { kind: "overdue"; restDays: number };

export function breakStatus(daysSinceLast: number | null, target: number): BreakStatus {
  if (daysSinceLast == null) return { kind: "first" };
  if (daysSinceLast <= 0) return { kind: "trained-today" };
  const restDays = daysSinceLast - 1;
  const allowed = restDaysAllowed(target);
  if (restDays < allowed) return { kind: "resting", restDays, daysLeft: allowed - restDays };
  if (restDays === allowed) return { kind: "resting", restDays, daysLeft: 0 };
  if (restDays === allowed + 1) return { kind: "due", restDays };
  return { kind: "overdue", restDays };
}

// Weeks run Sunday to Saturday; 1970-01-01 was a Thursday, 4 days after a Sunday.
function weekIndex(date: string): number {
  return Math.floor((parseDateOnlyUTC(date).getTime() / 86_400_000 + 4) / 7);
}

/** The Sunday (YYYY-MM-DD) that week `index` starts on. */
function weekSunday(index: number): string {
  return utcDateString(new Date((index * 7 - 4) * 86_400_000));
}

/** The Sunday that starts the week containing `date`. */
export function weekStartOf(date: string): string {
  return weekSunday(weekIndex(date));
}

/** The Sunday after `today`: when a goal changed today takes effect. */
export function nextWeekStart(today: string): string {
  return weekSunday(weekIndex(today) + 1);
}

/** A weekly goal change: `target` a week from the Sunday `effectiveWeek` on. */
export type GoalChange = { effectiveWeek: string; target: number };

/** The weekly goal for the week starting on a Sunday, or null with no goal set. */
export type GoalForWeek = (weekStart: string) => number | null;

/**
 * The goal for each week from the history of changes, oldest first (later
 * entries win for the same week). A week takes the latest change effective on
 * or before it; weeks before the first change take the earliest goal. With no
 * history every week takes `current`, the goal saved on the profile.
 */
export function goalForWeekFrom(changes: GoalChange[], current: number | null): GoalForWeek {
  if (changes.length === 0) return () => current;
  const sorted = [...changes].sort((a, b) => a.effectiveWeek.localeCompare(b.effectiveWeek));
  return (weekStart) => {
    let goal = sorted[0].target;
    for (const c of sorted) {
      if (c.effectiveWeek > weekStart) break;
      goal = c.target;
    }
    return goal;
  };
}

export type WeekProgress = {
  done: number;
  target: number;
  /** Workouts still needed this week. */
  remaining: number;
  /** Days left this week, today included when not yet trained. */
  daysLeft: number;
  /** Whether the goal can still be met this week. */
  reachable: boolean;
};

export function weekProgress(gymDayDates: string[], today: string, target: number): WeekProgress {
  const week = weekIndex(today);
  const days = new Set(gymDayDates.filter((d) => weekIndex(d) === week && d <= today));
  const done = days.size;
  const remaining = Math.max(0, target - done);
  const todayIdx = parseDateOnlyUTC(today).getUTCDay();
  const daysLeft = 7 - todayIdx - (days.has(today) ? 1 : 0);
  return { done, target, remaining, daysLeft, reachable: remaining <= daysLeft };
}

/**
 * Weeks in a row the goal was met, counting back from last week, plus this
 * week once it's met. This week not being met yet doesn't break it.
 */
export function weekStreak(gymDayDates: string[], today: string, target: number): number {
  const perWeek = new Map<number, Set<string>>();
  for (const d of gymDayDates) {
    if (diffDateOnlyDays(d, today) < 0) continue;
    const w = weekIndex(d);
    if (!perWeek.has(w)) perWeek.set(w, new Set());
    perWeek.get(w)!.add(d);
  }
  const met = (w: number) => (perWeek.get(w)?.size ?? 0) >= target;
  const current = weekIndex(today);
  let streak = met(current) ? 1 : 0;
  for (let w = current - 1; met(w); w--) streak++;
  return streak;
}
