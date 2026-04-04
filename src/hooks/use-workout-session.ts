"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { WorkoutSessionWithDetails, ExerciseSet } from "@/types";

export type PreviousSetsResult = {
  date: string;
  daysAgo: number;
  sets: ExerciseSet[];
} | null;

export function usePreviousSets(exerciseId: string) {
  return useQuery<PreviousSetsResult>({
    queryKey: ["previous-sets", exerciseId],
    queryFn: () => apiFetch(`/api/exercises/${exerciseId}/previous-sets`),
    staleTime: 5 * 60 * 1000,
  });
}

const SESSION_BASE = ["workout-session"];

export function useActiveSession(date?: string) {
  const queryClient = useQueryClient();

  const query = useQuery<WorkoutSessionWithDetails | null>({
    queryKey: [...SESSION_BASE, date ?? "active"],
    queryFn: () =>
      apiFetch(`/api/workout-sessions${date ? `?date=${date}` : ""}`),
  });

  const startSession = useMutation({
    mutationFn: () =>
      apiFetch<WorkoutSessionWithDetails>("/api/workout-sessions", {
        method: "POST",
      }),
    onSuccess: (data) => {
      queryClient.setQueryData([...SESSION_BASE, "active"], data);
    },
  });

  return { ...query, startSession };
}

export function useAddExercise(sessionId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (exerciseId: string) =>
      apiFetch(`/api/workout-sessions/${sessionId}/exercises`, {
        method: "POST",
        body: JSON.stringify({ exerciseId }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SESSION_BASE });
    },
  });
}

// Create a new set (completed or planned)
export function useAddSet(sessionId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      exerciseLogId,
      weight,
      reps,
      difficulty,
    }: {
      exerciseLogId: string;
      weight: number;
      reps: number;
      difficulty?: string | null;
    }) =>
      apiFetch(
        `/api/workout-sessions/${sessionId}/exercises/${exerciseLogId}/sets`,
        {
          method: "POST",
          body: JSON.stringify({ weight, reps, difficulty }),
        }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SESSION_BASE });
    },
  });
}

// Edit an existing set
export function useUpdateSet(sessionId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      exerciseLogId,
      setId,
      weight,
      reps,
      difficulty,
    }: {
      exerciseLogId: string;
      setId: string;
      weight: number;
      reps: number;
      difficulty?: string | null;
    }) =>
      apiFetch(
        `/api/workout-sessions/${sessionId}/exercises/${exerciseLogId}/sets`,
        {
          method: "PATCH",
          body: JSON.stringify({ setId, weight, reps, difficulty }),
        }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SESSION_BASE });
    },
  });
}

// Delete a set
export function useDeleteSet(sessionId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      exerciseLogId,
      setId,
    }: {
      exerciseLogId: string;
      setId: string;
    }) =>
      apiFetch(
        `/api/workout-sessions/${sessionId}/exercises/${exerciseLogId}/sets`,
        {
          method: "DELETE",
          body: JSON.stringify({ setId }),
        }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SESSION_BASE });
    },
  });
}

// Delete an exercise log from the session
export function useDeleteExercise(sessionId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (exerciseLogId: string) =>
      apiFetch(
        `/api/workout-sessions/${sessionId}/exercises/${exerciseLogId}`,
        { method: "DELETE" }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SESSION_BASE });
    },
  });
}
