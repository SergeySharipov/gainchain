import type { Goal } from "@/hooks/use-goals";
import { diffDateOnlyDays, parseDateOnlyUTC } from "@/lib/date";
import { goalProgress } from "@/lib/goal-progress";

/** Sunday-to-Saturday flags for the week holding `today`: true where the user trained. */
export function weekGymDays(gymDayDates: string[], today: string): boolean[] {
  const weekday = parseDateOnlyUTC(today).getUTCDay();
  const days = Array<boolean>(7).fill(false);
  for (const date of gymDayDates) {
    const offset = weekday + diffDateOnlyDays(today, date);
    if (offset >= 0 && offset < 7) days[offset] = true;
  }
  return days;
}

/** The unfinished goal furthest along, the one most worth a nudge; null if none. */
export function closestGoal(goals: Goal[], today: string): { goal: Goal; pct: number } | null {
  let best: { goal: Goal; pct: number } | null = null;
  for (const goal of goals) {
    const { achieved, pct } = goalProgress(goal, today);
    if (achieved || goal.currentValue == null) continue;
    if (!best || pct > best.pct) best = { goal, pct };
  }
  return best;
}

/** Body measurements older than this many days earn a reminder. */
export const MEASUREMENT_STALE_DAYS = 14;

/**
 * Days since the user's newest body measurement, when it is old enough to
 * remind them; null if it's recent or they have never logged one (no nagging
 * someone who doesn't track their body).
 */
export function staleMeasurementDays(
  measurements: Record<string, { date: string }[]>,
  today: string,
): number | null {
  let latest: string | null = null;
  for (const points of Object.values(measurements)) {
    for (const p of points) if (!latest || p.date > latest) latest = p.date;
  }
  if (!latest) return null;
  const days = diffDateOnlyDays(latest, today);
  return days >= MEASUREMENT_STALE_DAYS ? days : null;
}
