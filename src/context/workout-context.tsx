"use client";

import { usePathname, useSearchParams } from "next/navigation";
import {
  createContext,
  useContext,
  useCallback,
  useState,
  type ReactNode,
} from "react";
import {
  useActiveSession,
  useAddExercise,
  useAddSet,
  useUpdateSet,
  useDeleteSet,
  useDeleteExercise,
  useReplaceExercise,
  useReorderExercises,
} from "@/hooks/use-workout-session";
import { isDateOnly, localDateString } from "@/lib/date";
import type { WorkoutSessionWithDetails } from "@/types";

type WorkoutContextValue = {
  viewDate: string | undefined;
  selectDate: (date: string) => void;
  session: WorkoutSessionWithDetails | null;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  getOrCreateSessionId: () => Promise<string>;
  handleAddExercise: (exerciseId: string) => Promise<void>;
  handleAddMultipleExercises: (exerciseIds: string[]) => Promise<void>;
  handleReplaceExercise: (
    exerciseLogId: string,
    newExerciseId: string,
    keepSets?: boolean,
  ) => Promise<void>;
  handleReorderExercises: (orderedIds: string[]) => void;
  /** Exercises picked but not yet saved, shown as placeholder cards. */
  pendingExerciseIds: string[];
  addSet: ReturnType<typeof useAddSet>;
  updateSet: ReturnType<typeof useUpdateSet>;
  deleteSet: ReturnType<typeof useDeleteSet>;
  deleteExercise: ReturnType<typeof useDeleteExercise>;
};

/** Remove one occurrence of each id, so the same exercise picked twice keeps its second placeholder. */
function removeOnce(ids: string[], toRemove: string[]) {
  const next = [...ids];
  for (const id of toRemove) {
    const index = next.indexOf(id);
    if (index !== -1) next.splice(index, 1);
  }
  return next;
}

const WorkoutContext = createContext<WorkoutContextValue | null>(null);

export function WorkoutProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const dateParam = searchParams.get("date");
  const viewDate =
    // A day that doesn't exist, such as Feb 31, shows today.
    isDateOnly(dateParam) && dateParam !== localDateString()
      ? dateParam
      : undefined;
  const effectiveDate = viewDate ?? localDateString();

  const { data: session, isLoading, isError, refetch, createSession } = useActiveSession(effectiveDate);
  const addExercise = useAddExercise();
  const addSet = useAddSet(session?.id);
  const updateSet = useUpdateSet(session?.id);
  const deleteSet = useDeleteSet(session?.id);
  const deleteExercise = useDeleteExercise(session?.id);
  const replaceExercise = useReplaceExercise(session?.id);
  const reorderExercises = useReorderExercises(session?.id);

  const selectDate = useCallback(
    (date: string) => {
      const isToday = date === localDateString();
      // The page is client-only, so changing the day needs no server round-trip.
      // router.push waited on one, and on a weak gym signal the tap seemed to do nothing.
      window.history.pushState(null, "", isToday ? pathname : `${pathname}?date=${date}`);
    },
    [pathname],
  );

  const getOrCreateSessionId = useCallback(async (): Promise<string> => {
    if (session?.id) return session.id;
    const newSession = await createSession.mutateAsync(effectiveDate);
    return newSession.id;
  }, [session, createSession, effectiveDate]);

  const [pendingExerciseIds, setPendingExerciseIds] = useState<string[]>([]);

  const handleAddMultipleExercises = useCallback(
    async (exerciseIds: string[]) => {
      if (exerciseIds.length === 0) return;
      setPendingExerciseIds((ids) => [...ids, ...exerciseIds]);
      const remaining = [...exerciseIds];
      try {
        const sessionId = await getOrCreateSessionId();
        for (const exerciseId of exerciseIds) {
          await addExercise.mutateAsync({ sessionId, exerciseId });
          remaining.shift();
          setPendingExerciseIds((ids) => removeOnce(ids, [exerciseId]));
        }
      } finally {
        setPendingExerciseIds((ids) => removeOnce(ids, remaining));
      }
    },
    [getOrCreateSessionId, addExercise]
  );

  const handleAddExercise = useCallback(
    async (exerciseId: string) => {
      try {
        await handleAddMultipleExercises([exerciseId]);
      } catch {
        // The picker has already closed; the mutation cache shows the error toast.
      }
    },
    [handleAddMultipleExercises]
  );

  const handleReplaceExercise = useCallback(
    async (exerciseLogId: string, newExerciseId: string, keepSets?: boolean) => {
      await replaceExercise.mutateAsync({ exerciseLogId, newExerciseId, keepSets });
    },
    [replaceExercise]
  );

  const handleReorderExercises = useCallback(
    (orderedIds: string[]) => {
      reorderExercises.mutate(orderedIds);
    },
    [reorderExercises]
  );

  return (
    <WorkoutContext.Provider
      value={{
        viewDate,
        selectDate,
        session: session ?? null,
        isLoading,
        isError,
        refetch,
        getOrCreateSessionId,
        handleAddExercise,
        handleAddMultipleExercises,
        handleReplaceExercise,
        handleReorderExercises,
        pendingExerciseIds,
        addSet,
        updateSet,
        deleteSet,
        deleteExercise,
      }}
    >
      {children}
    </WorkoutContext.Provider>
  );
}

export function useWorkout() {
  const ctx = useContext(WorkoutContext);
  if (!ctx) throw new Error("useWorkout must be used within WorkoutProvider");
  return ctx;
}
