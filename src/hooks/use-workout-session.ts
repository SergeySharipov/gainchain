"use client";

import {
  useQuery,
  useMutation,
  useQueryClient,
  mutationOptions,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import type {
  WorkoutSessionWithDetails,
  ExerciseLogWithDetails,
  ExerciseSet,
} from "@/types";
import { QUERY_CONFIG } from "@/constants";
import type { GeneratedExercise } from "@/lib/generated-workout";

export type PreviousSetsResult = {
  date: string;
  daysAgo: number;
  sets: ExerciseSet[];
} | null;

export function usePreviousSets(exerciseId: string, beforeDate?: string) {
  return useQuery<PreviousSetsResult>({
    queryKey: queryKeys.previousSetsFor(exerciseId, beforeDate),
    queryFn: () =>
      apiFetch(
        `/api/exercises/${exerciseId}/previous-sets${beforeDate ? `?before=${beforeDate}` : ""}`,
      ),
    staleTime: QUERY_CONFIG.GC_TIME,
    enabled: !!exerciseId,
  });
}

export type SessionPr =
  | {
      kind: "weight";
      exerciseId: string;
      exerciseName: string;
      weight: number;
      previousWeight: number;
    }
  | {
      kind: "reps";
      exerciseId: string;
      exerciseName: string;
      /** The weight the extra reps were done at; 0 for bodyweight. */
      weight: number;
      reps: number;
      previousReps: number;
      /** Reps are seconds. */
      isTimeBased: boolean;
    };

export function useSessionSummary(
  sessionId: string | undefined,
  enabled: boolean,
) {
  return useQuery<{ prs: SessionPr[] }>({
    queryKey: queryKeys.sessionSummary(sessionId),
    queryFn: () => apiFetch(`/api/workout-sessions/${sessionId}/summary`),
    enabled: enabled && !!sessionId,
    // Sets change while logging; always refetch when the sheet opens.
    staleTime: 0,
  });
}

// Every mutation that edits a cached session carries this key, so overlapping
// edits can tell whether another one is still in flight.
const SESSION_MUTATION_KEY = queryKeys.sessions;

type SessionData = WorkoutSessionWithDetails | null;
type SessionSnapshot = [QueryKey, SessionData | undefined][];

/** Apply `update` to every cached copy of the session, returning a snapshot to roll back to. */
async function updateCachedSession(
  queryClient: QueryClient,
  sessionId: string | undefined,
  update: (session: WorkoutSessionWithDetails) => WorkoutSessionWithDetails,
): Promise<SessionSnapshot> {
  // Stop in-flight refetches from overwriting the optimistic state.
  await queryClient.cancelQueries({ queryKey: queryKeys.sessions });
  const snapshot = queryClient.getQueriesData<SessionData>({ queryKey: queryKeys.sessions });
  queryClient.setQueriesData<SessionData>({ queryKey: queryKeys.sessions }, (old) =>
    old && old.id === sessionId ? update(old) : old,
  );
  return snapshot;
}

function restoreSessions(queryClient: QueryClient, snapshot: SessionSnapshot | undefined) {
  snapshot?.forEach(([key, data]) => queryClient.setQueryData(key, data));
}

/**
 * Refetch sessions once the last overlapping edit settles. An earlier edit's
 * refetch would otherwise land mid-flight and briefly undo a later edit.
 * The settling mutation still counts as pending here, hence `> 1`.
 */
function refetchSessionsWhenIdle(queryClient: QueryClient) {
  if (queryClient.isMutating({ mutationKey: SESSION_MUTATION_KEY }) > 1) return;
  return queryClient.invalidateQueries({ queryKey: queryKeys.sessions });
}

/** Completed sets make a gym day, so changing them moves the week's progress and the streak. */
function refreshHabit(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: queryKeys.momentum });
  queryClient.invalidateQueries({ queryKey: queryKeys.streak });
}

function updateLog(
  session: WorkoutSessionWithDetails,
  exerciseLogId: string,
  update: (log: ExerciseLogWithDetails) => ExerciseLogWithDetails,
): WorkoutSessionWithDetails {
  return {
    ...session,
    exerciseLogs: session.exerciseLogs.map((log) =>
      log.id === exerciseLogId ? update(log) : log,
    ),
  };
}

export function useActiveSession(date?: string) {
  const queryClient = useQueryClient();

  const query = useQuery<WorkoutSessionWithDetails | null>({
    queryKey: queryKeys.session(date),
    queryFn: () =>
      apiFetch(`/api/workout-sessions${date ? `?date=${date}` : ""}`),
  });

  const createSession = useMutation({
    mutationFn: (sessionDate?: string) =>
      apiFetch<WorkoutSessionWithDetails>("/api/workout-sessions", {
        method: "POST",
        body: JSON.stringify({ date: sessionDate }),
      }),
    meta: { errorMessage: "Couldn't start the workout. Check your connection and try again." },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.session(date), data);
      queryClient.invalidateQueries({ queryKey: queryKeys.calendar });
    },
  });

  return { ...query, createSession };
}

export function setAttendedMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationFn: ({ date, attended }: { date: string; attended: boolean }) =>
      apiFetch<WorkoutSessionWithDetails>("/api/workout-sessions", {
        method: "POST",
        body: JSON.stringify({ date, attended }),
      }),
    meta: { errorMessage: "Couldn't update your gym day. Check your connection and try again." },
    onMutate: async ({ date, attended }) => {
      const key = queryKeys.session(date);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<SessionData>(key);
      // With no session yet the server creates one; the button's pending state covers that.
      if (previous) queryClient.setQueryData<SessionData>(key, { ...previous, attended });
      return { key, previous };
    },
    onError: (_error, _variables, context) => {
      if (context) queryClient.setQueryData(context.key, context.previous);
    },
    onSuccess: (session, { date }) => {
      queryClient.setQueryData(queryKeys.session(date), session);
      queryClient.invalidateQueries({ queryKey: queryKeys.calendar });
      queryClient.invalidateQueries({ queryKey: queryKeys.momentum });
      queryClient.invalidateQueries({ queryKey: queryKeys.streak });
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics });
    },
  });
}

export function useSetAttended() {
  const queryClient = useQueryClient();
  return useMutation(setAttendedMutationOptions(queryClient));
}

export function addExerciseMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationKey: SESSION_MUTATION_KEY,
    mutationFn: ({
      sessionId,
      exerciseId,
    }: {
      sessionId: string;
      exerciseId: string;
    }) =>
      apiFetch<ExerciseLogWithDetails>(`/api/workout-sessions/${sessionId}/exercises`, {
        method: "POST",
        body: JSON.stringify({ exerciseId, addTemplateSets: true }),
      }),
    meta: { errorMessage: "Couldn't add the exercise. Check your connection and try again." },
    // The server picks the template sets, so the card can't be drawn before it
    // answers; show the new log as soon as it does instead of after a refetch.
    onSuccess: (log, { sessionId }) => {
      queryClient.setQueriesData<SessionData>({ queryKey: queryKeys.sessions }, (old) =>
        old && old.id === sessionId && !old.exerciseLogs.some((l) => l.id === log.id)
          ? { ...old, exerciseLogs: [...old.exerciseLogs, log] }
          : old,
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.calendar });
    },
    onSettled: () => {
      refetchSessionsWhenIdle(queryClient);
    },
  });
}

export function useAddExercise() {
  const queryClient = useQueryClient();
  return useMutation(addExerciseMutationOptions(queryClient));
}

// Add a generated plan: every exercise with its planned sets, all or nothing.
export function addPlanMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationKey: SESSION_MUTATION_KEY,
    mutationFn: ({
      sessionId,
      exercises,
    }: {
      sessionId: string;
      exercises: Pick<GeneratedExercise, "exerciseId" | "sets">[];
    }) =>
      apiFetch<WorkoutSessionWithDetails>(`/api/workout-sessions/${sessionId}/plan`, {
        method: "POST",
        body: JSON.stringify({
          exercises: exercises.map(({ exerciseId, sets }) => ({ exerciseId, sets })),
        }),
      }),
    // The plan sheet stays open and shows its own error.
    meta: { silentError: true },
    onSuccess: (session) => {
      queryClient.setQueriesData<SessionData>({ queryKey: queryKeys.sessions }, (old) =>
        old && old.id === session.id ? session : old,
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.calendar });
    },
    onSettled: () => {
      refetchSessionsWhenIdle(queryClient);
    },
  });
}

export function useAddPlan() {
  const queryClient = useQueryClient();
  return useMutation(addPlanMutationOptions(queryClient));
}

// Create a new set (completed or planned)
export function addSetMutationOptions(
  queryClient: QueryClient,
  sessionId: string | undefined,
) {
  return mutationOptions({
    mutationKey: SESSION_MUTATION_KEY,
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
      apiFetch<ExerciseSet>(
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
    // The set entry sheet stays open and shows its own error.
    meta: { silentError: true },
    // Not optimistic: a new set needs its server id before it can be edited.
    // Insert it from the response so the sheet closes after one round trip.
    onSuccess: (set, variables) => {
      queryClient.setQueriesData<SessionData>({ queryKey: queryKeys.sessions }, (old) =>
        old && old.id === sessionId
          ? updateLog(old, variables.exerciseLogId, (log) => ({
              ...log,
              sets: [...log.sets.filter((s) => s.id !== set.id), set].sort(
                (a, b) => a.setNumber - b.setNumber,
              ),
            }))
          : old,
      );
      if (variables.difficulty) {
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics });
        queryClient.invalidateQueries({ queryKey: queryKeys.goals });
        refreshHabit(queryClient);
      }
    },
    onSettled: () => {
      refetchSessionsWhenIdle(queryClient);
    },
  });
}

export function useAddSet(sessionId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation(addSetMutationOptions(queryClient, sessionId));
}

// Edit an existing set
export function updateSetMutationOptions(
  queryClient: QueryClient,
  sessionId: string | undefined,
) {
  return mutationOptions({
    mutationKey: SESSION_MUTATION_KEY,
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
    meta: { errorMessage: "Couldn't save the set. Check your connection and try again." },
    onMutate: ({ exerciseLogId, setId, weight, reps, difficulty }) =>
      updateCachedSession(queryClient, sessionId, (session) =>
        updateLog(session, exerciseLogId, (log) => ({
          ...log,
          sets: log.sets.map((s) =>
            s.id === setId
              ? {
                  ...s,
                  weight,
                  reps,
                  // Mirrors the route: a difficulty is what marks a set completed.
                  difficulty: (difficulty || null) as ExerciseSet["difficulty"],
                  completed: !!difficulty,
                }
              : s,
          ),
        })),
      ),
    onError: (_error, _variables, snapshot) => restoreSessions(queryClient, snapshot),
    onSuccess: () => {
      // Editing a set can lower or undo a goal's best or a lift's stats, even
      // when it turns a completed set back into a planned one, so refetch either way.
      queryClient.invalidateQueries({ queryKey: queryKeys.goals });
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics });
      refreshHabit(queryClient);
    },
    onSettled: () => {
      refetchSessionsWhenIdle(queryClient);
    },
  });
}

export function useUpdateSet(sessionId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation(updateSetMutationOptions(queryClient, sessionId));
}

// Delete a set
export function deleteSetMutationOptions(
  queryClient: QueryClient,
  sessionId: string | undefined,
) {
  return mutationOptions({
    mutationKey: SESSION_MUTATION_KEY,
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
    meta: { errorMessage: "Couldn't delete the set. Check your connection and try again." },
    onMutate: ({ exerciseLogId, setId }) =>
      updateCachedSession(queryClient, sessionId, (session) =>
        updateLog(session, exerciseLogId, (log) => ({
          ...log,
          sets: log.sets.filter((s) => s.id !== setId),
        })),
      ),
    onError: (_error, _variables, snapshot) => restoreSessions(queryClient, snapshot),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics });
      queryClient.invalidateQueries({ queryKey: queryKeys.goals });
      refreshHabit(queryClient);
    },
    onSettled: () => {
      refetchSessionsWhenIdle(queryClient);
    },
  });
}

export function useDeleteSet(sessionId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation(deleteSetMutationOptions(queryClient, sessionId));
}

// Reorder exercise logs within a session
export function reorderExercisesMutationOptions(
  queryClient: QueryClient,
  sessionId: string | undefined,
) {
  return mutationOptions({
    mutationKey: SESSION_MUTATION_KEY,
    mutationFn: (orderedIds: string[]) =>
      apiFetch(`/api/workout-sessions/${sessionId}/exercises`, {
        method: "PATCH",
        body: JSON.stringify({ orderedIds }),
      }),
    meta: { errorMessage: "Couldn't save the new order. Check your connection and try again." },
    onMutate: (orderedIds) =>
      updateCachedSession(queryClient, sessionId, (session) => {
        const rank = new Map(orderedIds.map((id, index) => [id, index]));
        const exerciseLogs = [...session.exerciseLogs]
          .sort(
            (a, b) =>
              (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity),
          )
          .map((log, order) => ({ ...log, order }));
        return { ...session, exerciseLogs };
      }),
    onError: (_error, _variables, snapshot) => restoreSessions(queryClient, snapshot),
    onSettled: () => {
      refetchSessionsWhenIdle(queryClient);
    },
  });
}

export function useReorderExercises(sessionId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation(reorderExercisesMutationOptions(queryClient, sessionId));
}

// Replace an exercise in the session (swap to a different exercise)
export function replaceExerciseMutationOptions(
  queryClient: QueryClient,
  sessionId: string | undefined,
) {
  return mutationOptions({
    mutationKey: SESSION_MUTATION_KEY,
    mutationFn: ({
      exerciseLogId,
      newExerciseId,
      keepSets,
    }: {
      exerciseLogId: string;
      newExerciseId: string;
      keepSets?: boolean;
    }) =>
      apiFetch(
        `/api/workout-sessions/${sessionId}/exercises/${exerciseLogId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ newExerciseId, keepSets }),
        },
      ),
    meta: { errorMessage: "Couldn't replace the exercise. Check your connection and try again." },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.calendar });
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics });
      queryClient.invalidateQueries({ queryKey: queryKeys.goals });
      queryClient.invalidateQueries({ queryKey: queryKeys.previousSets });
      refreshHabit(queryClient);
      // Returned so the mutation stays pending until the new exercise is on screen.
      return queryClient.invalidateQueries({ queryKey: queryKeys.sessions });
    },
  });
}

export function useReplaceExercise(sessionId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation(replaceExerciseMutationOptions(queryClient, sessionId));
}

// Save a per-day note on an exercise log
export function updateExerciseNotesMutationOptions(
  queryClient: QueryClient,
  sessionId: string | undefined,
) {
  return mutationOptions({
    mutationKey: SESSION_MUTATION_KEY,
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
    meta: { errorMessage: "Couldn't save the note. Check your connection and try again." },
    onMutate: ({ exerciseLogId, notes }) =>
      updateCachedSession(queryClient, sessionId, (session) =>
        updateLog(session, exerciseLogId, (log) => ({
          ...log,
          notes: notes.trim() || null,
        })),
      ),
    onError: (_error, _variables, snapshot) => restoreSessions(queryClient, snapshot),
    onSettled: () => {
      refetchSessionsWhenIdle(queryClient);
    },
  });
}

export function useUpdateExerciseNotes(sessionId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation(updateExerciseNotesMutationOptions(queryClient, sessionId));
}

// Delete an exercise log from the session
export function deleteExerciseMutationOptions(
  queryClient: QueryClient,
  sessionId: string | undefined,
) {
  return mutationOptions({
    mutationKey: SESSION_MUTATION_KEY,
    mutationFn: (exerciseLogId: string) =>
      apiFetch(
        `/api/workout-sessions/${sessionId}/exercises/${exerciseLogId}`,
        { method: "DELETE" },
      ),
    meta: { errorMessage: "Couldn't remove the exercise. Check your connection and try again." },
    onMutate: (exerciseLogId) =>
      updateCachedSession(queryClient, sessionId, (session) => ({
        ...session,
        exerciseLogs: session.exerciseLogs.filter((log) => log.id !== exerciseLogId),
      })),
    onError: (_error, _variables, snapshot) => restoreSessions(queryClient, snapshot),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.calendar });
      // The removed exercise's sets no longer count toward PRs, trends, stats or goals.
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics });
      queryClient.invalidateQueries({ queryKey: queryKeys.goals });
      refreshHabit(queryClient);
    },
    onSettled: () => {
      refetchSessionsWhenIdle(queryClient);
    },
  });
}

export function useDeleteExercise(sessionId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation(deleteExerciseMutationOptions(queryClient, sessionId));
}
