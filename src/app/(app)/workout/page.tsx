"use client";

import { useState, useCallback } from "react";
import {
  useActiveSession,
  useAddExercise,
  useAddSet,
  useUpdateSet,
  useDeleteSet,
  useDeleteExercise,
  useCopySession,
} from "@/hooks/use-workout-session";
import { WorkoutHeader } from "@/components/workout/workout-header";
import { SessionSummary } from "@/components/workout/session-summary";
import { MuscleGroupTabs } from "@/components/workout/muscle-group-tabs";
import { ExerciseCard } from "@/components/workout/exercise-card";
import { FabAddExercise } from "@/components/workout/fab-add-exercise";
import { ExercisePickerSheet } from "@/components/workout/exercise-picker-sheet";
import { SetEntrySheet } from "@/components/workout/set-entry-sheet";
import { CalendarSheet } from "@/components/workout/calendar-sheet";
import { CoinBurst, useBTCReward } from "@/components/btc/coin-burst";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  ExerciseLogWithDetails,
  ExerciseSet,
  MuscleGroup,
  Difficulty,
} from "@/types";

export default function WorkoutPage() {
  const { data: session, isLoading, startSession } = useActiveSession();
  const addExercise = useAddExercise(session?.id);
  const addSet = useAddSet(session?.id);
  const updateSet = useUpdateSet(session?.id);
  const deleteSet = useDeleteSet(session?.id);
  const deleteExercise = useDeleteExercise(session?.id);
  const copySession = useCopySession();
  const { reward, triggerReward, clearReward } = useBTCReward();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [setEntryOpen, setSetEntryOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [activeExerciseLog, setActiveExerciseLog] =
    useState<ExerciseLogWithDetails | null>(null);
  const [targetSet, setTargetSet] = useState<ExerciseSet | null>(null);
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | null>(null);

  const activeMuscleGroups = Array.from(
    new Set(
      session?.exerciseLogs.map((log) => log.exercise.muscleGroup) ?? []
    )
  ) as MuscleGroup[];

  const filteredLogs = muscleFilter
    ? session?.exerciseLogs.filter(
        (log) => log.exercise.muscleGroup === muscleFilter
      )
    : session?.exerciseLogs;

  const handleAddExercise = async (exerciseId: string) => {
    if (!session) await startSession.mutateAsync();
    addExercise.mutate(exerciseId);
  };

  // "+" on card → open sheet in create mode
  const handleOpenAddSet = (exerciseLog: ExerciseLogWithDetails) => {
    setActiveExerciseLog(exerciseLog);
    setTargetSet(null);
    setSetEntryOpen(true);
  };

  // Tap completed chip → open sheet in edit mode
  const handleOpenEditSet = (
    exerciseLog: ExerciseLogWithDetails,
    set: ExerciseSet
  ) => {
    setActiveExerciseLog(exerciseLog);
    setTargetSet(set);
    setSetEntryOpen(true);
  };

  const handleSaveSet = useCallback(
    async (data: {
      setId?: string;
      weight: number;
      reps: number;
      difficulty?: Difficulty | null;
    }) => {
      if (!activeExerciseLog) return;

      if (data.setId) {
        // Edit mode
        await updateSet.mutateAsync({
          exerciseLogId: activeExerciseLog.id,
          setId: data.setId,
          weight: data.weight,
          reps: data.reps,
          difficulty: data.difficulty,
        });
      } else {
        // Create mode
        const result = await addSet.mutateAsync({
          exerciseLogId: activeExerciseLog.id,
          weight: data.weight,
          reps: data.reps,
          difficulty: data.difficulty,
        });
        if (result && typeof result === "object" && "btcEarned" in result) {
          const r = result as { btcEarned: number; multiplier: number };
          if (r.btcEarned > 0) triggerReward(r.btcEarned, r.multiplier);
        }
      }

      setSetEntryOpen(false);
      setTargetSet(null);
    },
    [addSet, updateSet, activeExerciseLog, triggerReward]
  );

  const handleDeleteSet = useCallback(
    async (setId: string) => {
      if (!activeExerciseLog) return;
      await deleteSet.mutateAsync({
        exerciseLogId: activeExerciseLog.id,
        setId,
      });
      setSetEntryOpen(false);
      setTargetSet(null);
    },
    [deleteSet, activeExerciseLog]
  );

  const handleCopySession = (sessionId: string) => {
    copySession.mutate(sessionId);
  };

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-12 w-full bg-white/[0.05]" />
        <Skeleton className="h-8 w-48 mx-auto bg-white/[0.05]" />
        <Skeleton className="h-32 w-full bg-white/[0.05]" />
        <Skeleton className="h-32 w-full bg-white/[0.05]" />
      </div>
    );
  }

  return (
    <>
      <WorkoutHeader
        sessionStartTime={session?.date ? new Date(session.date) : null}
        onCalendarClick={() => setCalendarOpen(true)}
      />
      <SessionSummary session={session ?? null} />

      {activeMuscleGroups.length > 0 && (
        <MuscleGroupTabs
          active={muscleFilter}
          onChange={setMuscleFilter}
          activeMuscleGroups={activeMuscleGroups}
        />
      )}

      <div className="px-4 space-y-3 pb-4">
        {!session || session.exerciseLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="text-4xl mb-4">🏋️</div>
            <h2 className="text-lg font-semibold mb-1">No exercises yet</h2>
            <p className="text-sm text-muted-foreground mb-6">
              Tap + to start your workout
            </p>
            <button
              onClick={() => {
                if (!session) startSession.mutate();
                setPickerOpen(true);
              }}
              className="px-6 py-2 rounded-full bg-cyan text-navy font-semibold text-sm"
            >
              Add First Exercise
            </button>
          </div>
        ) : (
          filteredLogs?.map((log) => (
            <ExerciseCard
              key={log.id}
              exerciseLog={log}
              onAddPlannedSet={() => handleOpenAddSet(log)}
              onCompleteSet={(set) => handleOpenEditSet(log, set)}
              onDelete={() => deleteExercise.mutate(log.id)}
            />
          ))
        )}
      </div>

      <FabAddExercise
        onClick={() => {
          if (!session) startSession.mutate();
          setPickerOpen(true);
        }}
      />

      <ExercisePickerSheet
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={handleAddExercise}
      />

      <SetEntrySheet
        open={setEntryOpen}
        onOpenChange={setSetEntryOpen}
        exerciseLog={activeExerciseLog}
        targetSet={targetSet}
        onSave={handleSaveSet}
        onDelete={handleDeleteSet}
        isPending={addSet.isPending || updateSet.isPending}
        isDeleting={deleteSet.isPending}
      />

      <CalendarSheet
        open={calendarOpen}
        onOpenChange={setCalendarOpen}
        onSelectSession={handleCopySession}
      />

      <CoinBurst reward={reward} onComplete={clearReward} />
    </>
  );
}
