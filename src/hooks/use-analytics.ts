"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { ANALYTICS } from "@/constants";

type WeeklyVolumeData = {
  muscleGroup: string;
  sets: number;
  volume: number;
  target: number;
  percentage: number;
};

type ProgressData = {
  week: string;
  volume: number;
  sets: number;
  sessions: number;
};

type HistoryItem = {
  id: string;
  date: string;
  duration: number | null;
  exerciseCount: number;
  setCount: number;
  totalVolume: number;
  muscleGroups: string[];
};

export function useWeeklyVolume() {
  return useQuery<WeeklyVolumeData[]>({
    queryKey: ["analytics", "weekly-volume"],
    queryFn: () => apiFetch("/api/analytics/weekly-volume"),
  });
}

export function useProgress() {
  return useQuery<ProgressData[]>({
    queryKey: ["analytics", "progress"],
    queryFn: () => apiFetch("/api/analytics/progress"),
  });
}

export function useWorkoutHistory() {
  return useQuery<{ items: HistoryItem[]; nextCursor: string | null }>({
    queryKey: ["analytics", "history"],
    queryFn: () => apiFetch(`/api/analytics/history?limit=${ANALYTICS.HISTORY_UI_LIMIT}`),
  });
}
