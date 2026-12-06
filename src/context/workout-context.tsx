"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  useContext,
  useCallback,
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
import { localDateString } from "@/lib/date";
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
  handleReplaceExercise: (exerciseLogId: string, newExerciseId: string) => Promise<void>;
  handleReorderExercises: (orderedIds: string[]) => void;
  addSet: ReturnType<typeof useAddSet>;
  updateSet: ReturnType<typeof useUpdateSet>;
  deleteSet: ReturnType<typeof useDeleteSet>;
  deleteExercise: ReturnType<typeof useDeleteExercise>;
};

const WorkoutContext = createContext<WorkoutContextValue | null>(null);

export function WorkoutProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const dateParam = searchParams.get("date");
  const viewDate =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) && dateParam !== localDateString()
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
      router.push(isToday ? pathname : `${pathname}?date=${date}`);
    },
    [router, pathname],
  );

  const getOrCreateSessionId = useCallback(async (): Promise<string> => {
    if (session?.id) return session.id;
    const newSession = await createSession.mutateAsync(effectiveDate);
    return newSession.id;
  }, [session, createSession, effectiveDate]);

  const handleAddExercise = useCallback(
    async (exerciseId: string) => {
      let sessionId = session?.id;
      if (!session) {
        const newSession = await createSession.mutateAsync(effectiveDate);
        sessionId = newSession.id;
      }
      if (!sessionId) return;
      await addExercise.mutateAsync({ sessionId, exerciseId });
    },
    [session, createSession, effectiveDate, addExercise]
  );

  const handleAddMultipleExercises = useCallback(
    async (exerciseIds: string[]) => {
      if (exerciseIds.length === 0) return;
      let sessionId = session?.id;
      if (!session) {
        const newSession = await createSession.mutateAsync(effectiveDate);
        sessionId = newSession.id;
      }
      if (!sessionId) return;
      for (const exerciseId of exerciseIds) {
        await addExercise.mutateAsync({ sessionId, exerciseId });
      }
    },
    [session, createSession, effectiveDate, addExercise]
  );

  const handleReplaceExercise = useCallback(
    async (exerciseLogId: string, newExerciseId: string) => {
      await replaceExercise.mutateAsync({ exerciseLogId, newExerciseId });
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
