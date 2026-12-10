"use client";

import { queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { showSuccessToast } from "@/lib/toast";

type MomentumData = {
  typicalGapDays: number | null;
  daysSinceLast: number | null;
  gymDayDates: string[];
};

export function useMomentum() {
  return useQuery<MomentumData>({
    queryKey: ["momentum"],
    queryFn: () => apiFetch("/api/gym-days/momentum"),
  });
}

export type StreakData = {
  weekDays: boolean[];
  daysThisWeek: number;
  /** This week's goal for streaks and XP: a change made this week waits for Sunday. */
  weeklyGoal: number | null;
  currentStreak: number;
  meetsWeeklyGoal: boolean;
  gymDaysCount: number;
  weeksOnGoal: number;
  xp: number;
  level: number;
  xpIntoLevel: number;
  /** XP the current level spans; null at the top level. */
  xpForNextLevel: number | null;
  pauseUsedThisMonth: boolean;
  /** The Sunday of the latest missed week that was paused, or null. */
  lastPausedWeek: string | null;
};

const streakQuery = queryOptions<StreakData>({
  queryKey: ["streak"],
  queryFn: () => apiFetch("/api/gym-days/streak"),
});

export function useStreak() {
  return useQuery(streakQuery);
}

/**
 * Refetch the level after a save that can change it, and celebrate when it
 * went up. Skipped until the level has been shown once: there's nothing to
 * compare with, and the next screen that shows it fetches it anyway.
 */
export async function refreshLevel(queryClient: QueryClient) {
  const before = queryClient.getQueryData(streakQuery.queryKey)?.level;
  if (before == null) return;
  try {
    const after = await queryClient.fetchQuery({ ...streakQuery, staleTime: 0 });
    if (after.level > before) showSuccessToast(`Level up! You're now level ${after.level}.`);
  } catch {
    // Offline or failed: the level catches up on the next fetch.
  }
}
