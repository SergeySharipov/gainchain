"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";

type StreakData = {
  weekDays: boolean[];
  daysThisWeek: number;
  currentStreak: number;
  meetsWeeklyGoal: boolean;
  gymDaysCount: number;
};

export function useStreak() {
  return useQuery<StreakData>({
    queryKey: ["streak"],
    queryFn: () => apiFetch("/api/gym-days/streak"),
  });
}
