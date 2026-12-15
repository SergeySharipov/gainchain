// The small win shown right after the habit happens. The wording is the same
// for a five-minute session and a sixty-minute one: showing up is the win.

const SHOWED_UP = [
  "Showed up. That counts.",
  "You're here. That's the hard part.",
  "Started. The rest is a bonus.",
  "Present. That counts.",
];

/** The toast for a day's first completed set (or a gym day marked attended). */
export function showedUpMessage(random: () => number = Math.random): string {
  return SHOWED_UP[Math.min(SHOWED_UP.length - 1, Math.floor(random() * SHOWED_UP.length))];
}

/** Streak lengths worth naming: every fourth week. */
export function isStreakMilestone(weeks: number): boolean {
  return weeks >= 4 && weeks % 4 === 0;
}

/** A session this short still counts, and the summary says so. */
export const SHORT_SESSION_MS = 15 * 60 * 1000;
export const SHORT_SESSION_SETS = 6;

type WinInput = {
  isToday: boolean;
  weeklyGoal: number | null;
  daysThisWeek: number;
  currentStreak: number;
  prCount: number;
  sets: number;
  /** Workout time in ms, when the sets are timed well enough to tell. */
  elapsedMs: number | null;
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * The first line of the workout summary: the first of these that applies.
 * A streak milestone, the weekly goal just met, a PR, a short session, or
 * simply that the user showed up.
 */
export function winLine(w: WinInput): string {
  const goalJustMet = w.isToday && w.weeklyGoal != null && w.daysThisWeek === w.weeklyGoal;

  if (goalJustMet && isStreakMilestone(w.currentStreak)) {
    return `Goal met. ${plural(w.currentStreak, "week")} in a row.`;
  }
  if (goalJustMet) {
    return w.currentStreak > 1
      ? `Goal met. ${plural(w.currentStreak, "week")} in a row.`
      : "Goal met. That's the week.";
  }
  if (w.prCount > 0) {
    return w.prCount === 1 ? "New PR today." : `${w.prCount} new PRs today.`;
  }
  const short =
    w.elapsedMs != null ? w.elapsedMs < SHORT_SESSION_MS : w.sets <= SHORT_SESSION_SETS;
  if (short) return "Short session, still counts.";
  return "Showed up. That counts.";
}
