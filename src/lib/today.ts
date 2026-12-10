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
