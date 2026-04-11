"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { ANALYTICS } from "@/constants";

type HistoryItem = {
  id: string;
  date: string;
  duration: number | null;
  exerciseCount: number;
  setCount: number;
  totalVolume: number;
  muscleGroups: string[];
};

type MonthStats = { sessions: number; sets: number; volume: number };

type MonthlySummary = {
  thisMonth: MonthStats;
  lastMonth: MonthStats;
};

type MuscleRecencyItem = {
  muscleGroup: string;
  daysSince: number;
  lastDate: string;
};

type RecentPR = {
  exerciseId: string;
  exerciseName: string;
  weight: number;
  previousWeight: number;
  date: string;
};

export function useWorkoutHistory() {
  return useQuery<{ items: HistoryItem[]; nextCursor: string | null }>({
    queryKey: ["analytics", "history"],
    queryFn: () => apiFetch(`/api/analytics/history?limit=${ANALYTICS.HISTORY_UI_LIMIT}`),
  });
}

export function useMonthlySummary() {
  return useQuery<MonthlySummary>({
    queryKey: ["analytics", "monthly-summary"],
    queryFn: () => apiFetch("/api/analytics/monthly-summary"),
  });
}

export function useMuscleRecency() {
  return useQuery<MuscleRecencyItem[]>({
    queryKey: ["analytics", "muscle-recency"],
    queryFn: () => apiFetch("/api/analytics/muscle-recency"),
  });
}

export function useRecentPRs() {
  return useQuery<RecentPR[]>({
    queryKey: ["analytics", "recent-prs"],
    queryFn: () => apiFetch("/api/analytics/recent-prs"),
  });
}
