"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { WorkoutSessionWithDetails } from "@/types";

const SESSION_KEY = ["workout-session", "active"];

export function useActiveSession() {
  const queryClient = useQueryClient();

  const query = useQuery<WorkoutSessionWithDetails | null>({
    queryKey: SESSION_KEY,
    queryFn: () => apiFetch("/api/workout-sessions"),
  });

  const startSession = useMutation({
    mutationFn: () =>
      apiFetch<WorkoutSessionWithDetails>("/api/workout-sessions", {
        method: "POST",
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(SESSION_KEY, data);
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
      queryClient.invalidateQueries({ queryKey: SESSION_KEY });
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
      queryClient.invalidateQueries({ queryKey: SESSION_KEY });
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
      queryClient.invalidateQueries({ queryKey: SESSION_KEY });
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
      queryClient.invalidateQueries({ queryKey: SESSION_KEY });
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
      queryClient.invalidateQueries({ queryKey: SESSION_KEY });
    },
  });
}

// Copy exercises from a previous session
export function useCopySession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (fromSessionId: string) =>
      apiFetch("/api/workout-sessions/copy", {
        method: "POST",
        body: JSON.stringify({ fromSessionId }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SESSION_KEY });
    },
  });
}
