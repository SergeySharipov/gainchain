"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import type { Exercise, MuscleGroup } from "@/types";

export function useExercises(muscleGroup?: MuscleGroup) {
  return useQuery<Exercise[]>({
    queryKey: queryKeys.exercises(muscleGroup),
    queryFn: () =>
      apiFetch(
        `/api/exercises${muscleGroup ? `?muscleGroup=${muscleGroup}` : ""}`
      ),
    staleTime: 60 * 60 * 1000, // 1 hour — exercises rarely change
  });
}

export type ExerciseSetting = { startingWeight: number };

/** The user's own setup for an exercise, such as the empty bar's weight. */
export function useExerciseSetting(exerciseId: string | undefined) {
  return useQuery<ExerciseSetting>({
    queryKey: queryKeys.exerciseSetting(exerciseId ?? ""),
    queryFn: () => apiFetch(`/api/exercises/${exerciseId}/settings`),
    enabled: !!exerciseId,
    staleTime: 60 * 60 * 1000, // Only this user changes it, through the hook below.
  });
}

export function useSaveExerciseSetting(exerciseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (setting: ExerciseSetting) =>
      apiFetch<ExerciseSetting>(`/api/exercises/${exerciseId}/settings`, {
        method: "PUT",
        body: JSON.stringify(setting),
      }),
    onSuccess: (saved) => queryClient.setQueryData(queryKeys.exerciseSetting(exerciseId), saved),
  });
}
