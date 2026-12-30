"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { ANALYTICS } from "@/constants";
import type { MusclePart } from "@/lib/muscle-parts";
import type { StrengthComparison } from "@/lib/strength-comparison";

type HistoryItem = {
  id: string;
  date: string;
  duration: number | null;
  exerciseCount: number;
  setCount: number;
  totalVolume: number;
  muscleGroups: string[];
};

type MuscleRecencyItem = {
  muscleGroup: string;
  daysSince: number;
  lastDate: string;
};

export function useWorkoutHistory() {
  return useQuery<{ items: HistoryItem[]; nextCursor: string | null }>({
    queryKey: queryKeys.workoutHistory,
    queryFn: () => apiFetch(`/api/analytics/history?limit=${ANALYTICS.HISTORY_UI_LIMIT}`),
  });
}

export type ProgressPeriod = "1m" | "3m" | "6m" | "1y";

export type ProgressTotals = {
  gymDays: number;
  prs: number;
  /**
   * Sunday-to-Saturday weeks on goal, each by the goal it had; null without a
   * goal. Missing from a response cached before the API returned it.
   */
  goalWeeks?: number | null;
};

export type DayBest = { date: string; oneRepMax: number };

export type LiftTrend = {
  exerciseId: string;
  exerciseName: string;
  /** Estimated 1RM compared: start of period (or last time before it) vs end. */
  start: DayBest;
  end: DayBest;
  points: DayBest[];
  /** 1 means `start` is the last time before the period, not a day within it. */
  daysInPeriod: number;
};

export type ProgressData = {
  period: ProgressPeriod;
  weeks: number;
  start: string;
  end: string;
  current: ProgressTotals;
  previous: ProgressTotals;
  lifts: LiftTrend[];
  muscleSets: { muscleGroup: string; sets: number }[];
  /** Missing from a response cached before the API returned it. */
  partSets?: { part: MusclePart; sets: number }[];
};

export function useProgress(period: ProgressPeriod) {
  return useQuery<ProgressData>({
    queryKey: queryKeys.progress(period),
    queryFn: () => apiFetch(`/api/analytics/progress?period=${period}`),
    // Keep the last period on screen while the next one loads.
    placeholderData: keepPreviousData,
  });
}

export function useMuscleRecency() {
  return useQuery<MuscleRecencyItem[]>({
    queryKey: queryKeys.muscleRecency,
    queryFn: () => apiFetch("/api/analytics/muscle-recency"),
  });
}

/**
 * The date each muscle part was last trained, up to today or before the day
 * `before`. A part missing from the loaded map was never trained.
 */
export function useMuscleParts(before?: string) {
  return useQuery({
    queryKey: queryKeys.muscleParts(before),
    queryFn: () =>
      apiFetch<{ part: MusclePart; lastDate: string }[]>(
        `/api/analytics/muscle-parts${before ? `?before=${before}` : ""}`,
      ),
    select: lastDateByPart,
  });
}

function lastDateByPart(parts: { part: MusclePart; lastDate: string }[]) {
  return new Map(parts.map(({ part, lastDate }) => [part, lastDate]));
}

export type PartHistoryDay = {
  date: string;
  exercises: { id: string; name: string; sets: number }[];
};

export function useMusclePartHistory(part: MusclePart) {
  return useQuery<PartHistoryDay[]>({
    queryKey: queryKeys.musclePartHistory(part),
    queryFn: () => apiFetch(`/api/analytics/muscle-parts/${part}`),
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
    queryKey: queryKeys.exerciseStats(exerciseId, period),
    queryFn: () => apiFetch(`/api/analytics/exercise-stats?exerciseId=${exerciseId}&period=${period}`),
    enabled: !!exerciseId,
  });
}

/** How the user's current strength on a competition lift compares; null for other exercises. */
export function useStrengthComparison(exerciseId: string | null) {
  return useQuery<{ comparison: StrengthComparison | null }>({
    queryKey: queryKeys.strengthComparison(exerciseId),
    queryFn: () => apiFetch(`/api/analytics/strength-comparison?exerciseId=${exerciseId}`),
    enabled: !!exerciseId,
  });
}
