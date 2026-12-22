"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

type MomentumData = {
  typicalGapDays: number | null;
  daysSinceLast: number | null;
  gymDayDates: string[];
};

export function useMomentum() {
  return useQuery<MomentumData>({
    queryKey: queryKeys.momentum,
    queryFn: () => apiFetch("/api/gym-days/momentum"),
  });
}

export type StreakData = {
  weekDays: boolean[];
  daysThisWeek: number;
  /** This week's goal for the streak: a change made this week waits for Sunday. */
  weeklyGoal: number | null;
  currentStreak: number;
  meetsWeeklyGoal: boolean;
  gymDaysCount: number;
  pauseUsedThisMonth: boolean;
  /** The Sunday of the latest missed week that was paused, or null. */
  lastPausedWeek: string | null;
};

export function useStreak() {
  return useQuery<StreakData>({
    queryKey: queryKeys.streak,
    queryFn: () => apiFetch("/api/gym-days/streak"),
  });
}
