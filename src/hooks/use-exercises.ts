"use client";

import {
  mutationOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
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

export type ExerciseSetting = { startingWeight: number; note: string | null };

/** The user's own setup for an exercise, such as the empty bar's weight and their note. */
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
    mutationFn: (setting: Pick<ExerciseSetting, "startingWeight">) =>
      apiFetch<ExerciseSetting>(`/api/exercises/${exerciseId}/settings`, {
        method: "PUT",
        body: JSON.stringify(setting),
      }),
    onSuccess: (saved) => queryClient.setQueryData(queryKeys.exerciseSetting(exerciseId), saved),
  });
}

/** Save the note the user sees on this exercise every day. */
export function saveExerciseNoteMutationOptions(queryClient: QueryClient, exerciseId: string) {
  const queryKey = queryKeys.exerciseSetting(exerciseId);
  return mutationOptions({
    mutationFn: (note: string) =>
      apiFetch<ExerciseSetting>(`/api/exercises/${exerciseId}/settings`, {
        method: "PUT",
        body: JSON.stringify({ note }),
      }),
    meta: { errorMessage: "Couldn't save the note. Check your connection and try again." },
    onMutate: async (note) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<ExerciseSetting>(queryKey);
      queryClient.setQueryData<ExerciseSetting>(
        queryKey,
        (old) => old && { ...old, note: note.trim() || null },
      );
      return previous;
    },
    onError: (_error, _note, previous) => queryClient.setQueryData(queryKey, previous),
    onSuccess: (saved) => queryClient.setQueryData(queryKey, saved),
  });
}

export function useSaveExerciseNote(exerciseId: string) {
  const queryClient = useQueryClient();
  return useMutation(saveExerciseNoteMutationOptions(queryClient, exerciseId));
}
