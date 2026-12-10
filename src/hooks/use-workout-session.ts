"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { WorkoutSessionWithDetails, ExerciseSet } from "@/types";
import { QUERY_CONFIG } from "@/constants";

export type PreviousSetsResult = {
  date: string;
  daysAgo: number;
  sets: ExerciseSet[];
} | null;

export function usePreviousSets(exerciseId: string, beforeDate?: string) {
  return useQuery<PreviousSetsResult>({
    queryKey: ["previous-sets", exerciseId, beforeDate ?? "today"],
    queryFn: () =>
      apiFetch(
        `/api/exercises/${exerciseId}/previous-sets${beforeDate ? `?before=${beforeDate}` : ""}`,
      ),
    staleTime: QUERY_CONFIG.GC_TIME,
    enabled: !!exerciseId,
  });
}

export type SessionPr = {
  exerciseId: string;
  exerciseName: string;
  weight: number;
  previousWeight: number;
};

export function useSessionSummary(
  sessionId: string | undefined,
  enabled: boolean,
) {
  return useQuery<{ prs: SessionPr[] }>({
    queryKey: ["workout-session-summary", sessionId],
    queryFn: () => apiFetch(`/api/workout-sessions/${sessionId}/summary`),
    enabled: enabled && !!sessionId,
    // Sets change while logging; always refetch when the sheet opens.
    staleTime: 0,
  });
}

const SESSION_BASE = "workout-session";
const CALENDAR_BASE = "calendar";
const ANALYTICS_BASE = "analytics";

export function useActiveSession(date?: string) {
  const queryClient = useQueryClient();

  const query = useQuery<WorkoutSessionWithDetails | null>({
    queryKey: [SESSION_BASE, date ?? "active"],
    queryFn: () =>
      apiFetch(`/api/workout-sessions${date ? `?date=${date}` : ""}`),
  });

  const createSession = useMutation({
    mutationFn: (sessionDate?: string) =>
      apiFetch<WorkoutSessionWithDetails>("/api/workout-sessions", {
        method: "POST",
        body: JSON.stringify({ date: sessionDate }),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData([SESSION_BASE, date ?? "active"], data);
      queryClient.invalidateQueries({ queryKey: [CALENDAR_BASE] });
    },
  });

  return { ...query, createSession };
}

export function useSetAttended() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ date, attended }: { date: string; attended: boolean }) =>
      apiFetch<WorkoutSessionWithDetails>("/api/workout-sessions", {
        method: "POST",
        body: JSON.stringify({ date, attended }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SESSION_BASE] });
      queryClient.invalidateQueries({ queryKey: [CALENDAR_BASE] });
      queryClient.invalidateQueries({ queryKey: ["momentum"] });
      queryClient.invalidateQueries({ queryKey: [ANALYTICS_BASE] });
    },
  });
}

export function useAddExercise() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      sessionId,
      exerciseId,
    }: {
      sessionId: string;
      exerciseId: string;
    }) =>
      apiFetch(`/api/workout-sessions/${sessionId}/exercises`, {
        method: "POST",
        body: JSON.stringify({ exerciseId, addTemplateSets: true }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SESSION_BASE] });
      queryClient.invalidateQueries({ queryKey: [CALENDAR_BASE] });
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
      setNumber,
      timestamp,
    }: {
      exerciseLogId: string;
      weight: number;
      reps: number;
      difficulty?: string | null;
      /** Set when restoring a deleted set to keep its position. */
      setNumber?: number;
      timestamp?: string;
    }) =>
      apiFetch(
        `/api/workout-sessions/${sessionId}/exercises/${exerciseLogId}/sets`,
        {
          method: "POST",
          body: JSON.stringify({
            weight,
            reps,
            difficulty,
            setNumber,
            timestamp,
          }),
        },
      ),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [SESSION_BASE] });
      if (variables.difficulty) {
        queryClient.invalidateQueries({ queryKey: [ANALYTICS_BASE] });
      }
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
        },
      ),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [SESSION_BASE] });
      if (variables.difficulty) {
        queryClient.invalidateQueries({ queryKey: [ANALYTICS_BASE] });
      }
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
        },
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SESSION_BASE] });
      queryClient.invalidateQueries({ queryKey: [ANALYTICS_BASE] });
    },
  });
}

// Reorder exercise logs within a session
export function useReorderExercises(sessionId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (orderedIds: string[]) =>
      apiFetch(`/api/workout-sessions/${sessionId}/exercises`, {
        method: "PATCH",
        body: JSON.stringify({ orderedIds }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SESSION_BASE] });
    },
  });
}

// Replace an exercise in the session (swap to a different exercise)
export function useReplaceExercise(sessionId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      exerciseLogId,
      newExerciseId,
    }: {
      exerciseLogId: string;
      newExerciseId: string;
    }) =>
      apiFetch(
        `/api/workout-sessions/${sessionId}/exercises/${exerciseLogId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ newExerciseId }),
        },
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SESSION_BASE] });
      queryClient.invalidateQueries({ queryKey: [CALENDAR_BASE] });
      queryClient.invalidateQueries({ queryKey: [ANALYTICS_BASE] });
      queryClient.invalidateQueries({ queryKey: ["previous-sets"] });
    },
  });
}

// Save a per-day note on an exercise log
export function useUpdateExerciseNotes(sessionId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      exerciseLogId,
      notes,
    }: {
      exerciseLogId: string;
      notes: string;
    }) =>
      apiFetch(
        `/api/workout-sessions/${sessionId}/exercises/${exerciseLogId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ notes }),
        },
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SESSION_BASE] });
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
        { method: "DELETE" },
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SESSION_BASE] });
      queryClient.invalidateQueries({ queryKey: [CALENDAR_BASE] });
    },
  });
}
