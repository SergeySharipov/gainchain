import { diffDateOnlyDays } from "@/lib/date";
import { weeksOnGoal, type GoalForWeek } from "@/lib/habit";

// Levels reward showing up, nothing else: XP is never stored, only recomputed
// from gym days and the weekly goal history, and a missed week takes none away.

const XP_PER_GYM_DAY = 10;
/** For each week (Sunday to Saturday) the goal is met; this week's as soon as it is. */
const XP_PER_GOAL_WEEK = 20;
export const MAX_LEVEL = 100;

/** Total XP needed to reach `level`: 0 for level 1, 7,880 for level 100. */
export function xpForLevel(level: number): number {
  return Math.round(8 * (level - 1) ** 1.5);
}

type Level = {
  level: number;
  /** XP earned since reaching this level. */
  xpIntoLevel: number;
  /** XP this level spans, from reaching it to the next; null at the cap. */
  xpForNextLevel: number | null;
};

export function levelFromXp(xp: number): Level {
  let level = 1;
  while (level < MAX_LEVEL && xpForLevel(level + 1) <= xp) level++;
  return {
    level,
    xpIntoLevel: xp - xpForLevel(level),
    xpForNextLevel: level < MAX_LEVEL ? xpForLevel(level + 1) - xpForLevel(level) : null,
  };
}

/** 10 XP per gym day up to today, plus 20 per week on goal. */
export function totalXp(gymDayDates: string[], goalForWeek: GoalForWeek, today: string): number {
  const gymDays = new Set(gymDayDates.filter((d) => diffDateOnlyDays(d, today) >= 0)).size;
  return gymDays * XP_PER_GYM_DAY + weeksOnGoal(gymDayDates, today, goalForWeek) * XP_PER_GOAL_WEEK;
}
