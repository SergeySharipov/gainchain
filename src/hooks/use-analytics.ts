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

export type ExerciseStatsPeriod = "all" | "year" | "6months" | "3months" | "30days";

export type ExerciseStatsChartPoint = {
  date: string;
  oneRepMax: number;
  volume: number;
  maxWeight: number;
  maxReps: number;
  totalSets: number;
  totalReps: number;
};

export type ExerciseStatsSummary = {
  maxOneRepMax: { value: number; date: string };
  maxVolume: { value: number; date: string };
  maxWeight: { value: number; date: string };
  maxReps: { value: number; date: string };
};

export type ExerciseStatsData = {
  chartData: ExerciseStatsChartPoint[];
  summary: ExerciseStatsSummary;
};

export function useExerciseStats(exerciseId: string | null, period: ExerciseStatsPeriod) {
  return useQuery<ExerciseStatsData>({
    queryKey: ["analytics", "exercise-stats", exerciseId, period],
    queryFn: () => apiFetch(`/api/analytics/exercise-stats?exerciseId=${exerciseId}&period=${period}`),
    enabled: !!exerciseId,
  });
}
