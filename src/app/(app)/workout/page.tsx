"use client";

import { Flag } from "lucide-react";
import { Suspense, useState, useCallback, useRef } from "react";
import { getCookie, setCookie, deleteCookie } from "@/lib/cookies";
import { APP_COOKIES } from "@/constants";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { WorkoutProvider, useWorkout } from "@/context/workout-context";
import { useSetAttended } from "@/hooks/use-workout-session";
import { localDateString, parseDateOnlyLocal } from "@/lib/date";
import { WorkoutHeader } from "@/components/workout/workout-header";
import { SessionSummary } from "@/components/workout/session-summary";
import { MuscleGroupTabs } from "@/components/workout/muscle-group-tabs";
import { ExerciseCard } from "@/components/workout/exercise-card";
import { FabAddExercise } from "@/components/workout/fab-add-exercise";
import { WorkoutCompleteSheet } from "@/components/workout/workout-complete-sheet";
import { UndoToast } from "@/components/workout/undo-toast";
import { PendingExerciseCard } from "@/components/workout/pending-exercise-card";
import { showErrorToast, showSuccessToast } from "@/lib/toast";
import { showedUpMessage } from "@/lib/win";
import { RestTimer } from "@/components/workout/rest-timer";
import { useRestTimer } from "@/hooks/use-rest-timer";
import { useSlideIn } from "@/hooks/use-slide-in";
import { ExercisePickerSheet } from "@/components/workout/exercise-picker-sheet";
import { SetEntrySheet } from "@/components/workout/set-entry-sheet";
import { CalendarSheet } from "@/components/workout/calendar-sheet";
import { AddFromDaySheet } from "@/components/workout/add-from-day-sheet";
import { AiGenerateSheet } from "@/components/workout/ai-generate-sheet";
import { AiAutoPlanSheet } from "@/components/workout/ai-auto-plan-sheet";
import { AiFeedbackSheet } from "@/components/workout/ai-feedback-sheet";
import { TodayPanel } from "@/components/workout/today-panel";
import { WeekLine } from "@/components/streak/week-summary";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type {
  ExerciseLogWithDetails,
  ExerciseSet,
  MuscleGroup,
  Difficulty,
} from "@/types";

function SortableExerciseCard({
  log,
  ...cardProps
}: {
  log: ExerciseLogWithDetails;
} & Omit<React.ComponentProps<typeof ExerciseCard>, "exerciseLog" | "sortableProps">) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: log.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <ExerciseCard
      exerciseLog={log}
      sortableProps={{
        setNodeRef,
        style,
        listeners: listeners ?? {},
        attributes: attributes ?? {},
        isDragging,
      }}
      {...cardProps}
    />
  );
}

function WorkoutPageContent() {
  const {
    viewDate,
    selectDate,
    session,
    isLoading,
    isError,
    refetch,
    handleAddExercise,
    handleAddMultipleExercises,
    handleReplaceExercise,
    handleReorderExercises,
    pendingExerciseIds,
    addSet,
    updateSet,
    deleteSet,
    deleteExercise,
  } = useWorkout();
  const setAttended = useSetAttended();
  const rest = useRestTimer();
  const [undoDelete, setUndoDelete] = useState<{
    exerciseLogId: string;
    set: ExerciseSet;
  } | null>(null);
  const dismissUndo = useCallback(() => setUndoDelete(null), []);
  // Undo re-adds the set at its old setNumber, so it must wait for the delete to land.
  const pendingDeleteRef = useRef<Promise<unknown> | null>(null);
  const isToday = !viewDate || viewDate === localDateString();
  const attendedDate = viewDate ?? localDateString();
  const slideIn = useSlideIn(attendedDate);

  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const shiftDay = useCallback(
    (delta: number) => {
      const d = parseDateOnlyLocal(viewDate ?? localDateString());
      d.setDate(d.getDate() + delta);
      selectDate(localDateString(d));
    },
    [viewDate, selectDate]
  );
  const onSwipeStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    swipeStart.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
  };
  const onSwipeEnd = (e: React.TouchEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    shiftDay(dx < 0 ? 1 : -1); // swipe left → next day, right → previous
  };

  const [pickerOpen, setPickerOpen] = useState(false);
  const [fromDayOpen, setFromDayOpen] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [autoPlanOpen, setAutoPlanOpen] = useState(false);
  const [setEntryOpen, setSetEntryOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [activeExerciseLog, setActiveExerciseLog] =
    useState<ExerciseLogWithDetails | null>(null);
  const [targetSet, setTargetSet] = useState<ExerciseSet | null>(null);
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<ExerciseLogWithDetails | null>(null);
  const [replaceKeepSets, setReplaceKeepSets] = useState(false);
  const [removeAllOpen, setRemoveAllOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<ExerciseLogWithDetails | null>(null);

  const pointerSensor = useSensor(PointerSensor, {
    activationConstraint: { distance: 8 },
  });
  const touchSensor = useSensor(TouchSensor, {
    activationConstraint: { delay: 200, tolerance: 5 },
  });
  const sensors = useSensors(pointerSensor, touchSensor);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id || !session) return;

      const logs = session.exerciseLogs;
      const oldIndex = logs.findIndex((l) => l.id === active.id);
      const newIndex = logs.findIndex((l) => l.id === over.id);
      if (oldIndex === -1 || newIndex === -1) return;

      const reordered = arrayMove(logs, oldIndex, newIndex);
      handleReorderExercises(reordered.map((l) => l.id));
    },
    [session, handleReorderExercises]
  );

  const [selectedExerciseLogId, setSelectedExerciseLogId] = useState<string | null>(
    () => getCookie(APP_COOKIES.SELECTED_EXERCISE_LOG)
  );

  const handleSelectExercise = useCallback((id: string) => {
    const next = id === selectedExerciseLogId ? null : id;
    setSelectedExerciseLogId(next);
    if (next) {
      setCookie(APP_COOKIES.SELECTED_EXERCISE_LOG, next);
    } else {
      deleteCookie(APP_COOKIES.SELECTED_EXERCISE_LOG);
    }
  }, [selectedExerciseLogId]);

  const activeMuscleGroups = Array.from(
    new Set(
      session?.exerciseLogs.map((log) => log.exercise.muscleGroup) ?? []
    )
  ) as MuscleGroup[];

  // Filtering a few cards isn't worth a row of tabs.
  const showMuscleTabs = activeMuscleGroups.length >= 3;
  // Ignore a filter left over after the tabs hide or its group's last exercise goes.
  const activeFilter =
    showMuscleTabs && muscleFilter && activeMuscleGroups.includes(muscleFilter)
      ? muscleFilter
      : null;

  const filteredLogs = activeFilter
    ? session?.exerciseLogs.filter(
        (log) => log.exercise.muscleGroup === activeFilter
      )
    : session?.exerciseLogs;

  const handleOpenAddSet = (exerciseLog: ExerciseLogWithDetails) => {
    rest.stop();
    setActiveExerciseLog(exerciseLog);
    setTargetSet(null);
    addSet.reset();
    updateSet.reset();
    setSetEntryOpen(true);
  };

  const handleOpenEditSet = (
    exerciseLog: ExerciseLogWithDetails,
    set: ExerciseSet
  ) => {
    // Rest is over once the next set is started; no need to skip it by hand.
    rest.stop();
    setActiveExerciseLog(exerciseLog);
    setTargetSet(set);
    updateSet.reset();
    deleteSet.reset();
    setSetEntryOpen(true);
  };

  // The day's first completed set is the moment "I showed up" becomes true, so
  // acknowledge it then. A day already marked attended was acknowledged.
  const celebrateFirstSet = useCallback(() => {
    if (!session || session.attended) return;
    const hasCompleted = session.exerciseLogs.some((l) => l.sets.some((s) => s.completed));
    if (!hasCompleted) showSuccessToast(showedUpMessage());
  }, [session]);

  const handleSaveSet = useCallback(
    async (data: {
      setId?: string;
      weight: number;
      reps: number;
      difficulty?: Difficulty | null;
    }) => {
      if (!activeExerciseLog) return;

      const startRest = isToday && data.difficulty && !targetSet?.completed;
      const completesSet = !!data.difficulty && !targetSet?.completed;

      if (data.setId) {
        // Optimistic: the set updates on screen right away. On failure it
        // rolls back and the mutation cache shows an error toast.
        updateSet.mutate({
          exerciseLogId: activeExerciseLog.id,
          setId: data.setId,
          weight: data.weight,
          reps: data.reps,
          difficulty: data.difficulty,
        });
        if (startRest) rest.start();
        if (completesSet) celebrateFirstSet();
        setSetEntryOpen(false);
        setTargetSet(null);
        return;
      }

      try {
        await addSet.mutateAsync({
          exerciseLogId: activeExerciseLog.id,
          weight: data.weight,
          reps: data.reps,
          difficulty: data.difficulty,
        });
        if (startRest) rest.start();
        if (completesSet) celebrateFirstSet();
        setSetEntryOpen(false);
        setTargetSet(null);
      } catch {
        // Keep the sheet open: it shows the error and the user can retry.
      }
    },
    [addSet, updateSet, activeExerciseLog, targetSet, isToday, rest, celebrateFirstSet]
  );

  const handleCompleteAllSets = useCallback(
    (exerciseLog: ExerciseLogWithDetails) => {
      if (exerciseLog.sets.some((s) => !s.completed)) celebrateFirstSet();
      for (const set of exerciseLog.sets.filter((s) => !s.completed)) {
        updateSet.mutate({
          exerciseLogId: exerciseLog.id,
          setId: set.id,
          weight: set.weight ?? 0,
          reps: set.reps ?? 0,
          difficulty: "NORMAL",
        });
      }
    },
    [updateSet, celebrateFirstSet]
  );

  const handleDeleteSet = useCallback(
    (setId: string) => {
      if (!activeExerciseLog) return;
      const removed = activeExerciseLog.sets.find((s) => s.id === setId);
      // Optimistic: the set disappears right away; on failure it comes back
      // with an error toast, and the undo offer goes away.
      pendingDeleteRef.current = deleteSet
        .mutateAsync({ exerciseLogId: activeExerciseLog.id, setId })
        .catch(() => setUndoDelete(null));
      if (removed) {
        setUndoDelete({ exerciseLogId: activeExerciseLog.id, set: removed });
      }
      setSetEntryOpen(false);
      setTargetSet(null);
    },
    [deleteSet, activeExerciseLog]
  );

  const handleUndoDelete = async () => {
    if (!undoDelete) return;
    const { exerciseLogId, set } = undoDelete;
    setUndoDelete(null);
    try {
      await pendingDeleteRef.current;
      await addSet.mutateAsync({
        exerciseLogId,
        weight: set.weight ?? 0,
        reps: set.reps ?? 0,
        difficulty: set.completed ? set.difficulty : null,
        setNumber: set.setNumber,
        timestamp: new Date(set.timestamp).toISOString(),
      });
    } catch {
      // addSet doesn't toast (the set sheet shows its errors), and no sheet is open here.
      showErrorToast("Couldn't restore the set. Check your connection and try again.");
    }
  };

  if (isError && !session) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-24 text-center">
        <h2 className="text-lg font-semibold mb-1">Couldn&apos;t load this day</h2>
        <p className="text-sm text-muted-foreground mb-6">
          Your workout is safe. Check your connection and try again.
        </p>
        <Button
          onClick={() => refetch()}
          className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
        >
          Retry
        </Button>
      </div>
    );
  }

  const isEmptyDay =
    (!session || session.exerciseLogs.length === 0) && pendingExerciseIds.length === 0;

  // Edits and deletes close the sheet straight away and report failures as toasts.
  const saveError =
    addSet.error != null ? "Not saved. Check your connection and try again." : null;

  return (
    <>
      <WorkoutHeader
        onCalendarClick={() => setCalendarOpen(true)}
        onAiFeedbackClick={() => setFeedbackOpen(true)}
        onGoToToday={() => selectDate(localDateString())}
        onRemoveAll={
          session && session.exerciseLogs.length > 0
            ? () => setRemoveAllOpen(true)
            : undefined
        }
        viewDate={viewDate}
        restDuration={rest.duration}
        onRestDurationChange={rest.setDuration}
      />
      <SessionSummary session={session ?? null} />
      {/* An empty today shows the habit card, which says the same with more. */}
      {!(isToday && isEmptyDay) && <WeekLine />}

      {showMuscleTabs && (
        <MuscleGroupTabs
          active={activeFilter}
          onChange={setMuscleFilter}
          activeMuscleGroups={activeMuscleGroups}
        />
      )}

      {/* Clips the slide-in, which would otherwise make the page scroll sideways. */}
      <div className="overflow-x-clip" onTouchStart={onSwipeStart} onTouchEnd={onSwipeEnd}>
        {/* Bottom padding clears the add FAB and rest timer, which float above the nav. */}
        <div
          key={attendedDate}
          className={cn("px-4 space-y-3 pb-[5.5rem] min-h-[50vh]", slideIn)}
        >
          {isLoading ? (
            <ExerciseCardSkeletons />
          ) : isEmptyDay ? (
            <div>
              {isToday && (
                <TodayPanel today={attendedDate} onAdd={handleAddMultipleExercises} />
              )}
              <div
                className={cn(
                  "flex flex-col items-center justify-center text-center",
                  isToday ? "py-6" : "py-20",
                )}
              >
                {!isToday && (
                  <>
                    <div className="text-4xl mb-4">🏋️</div>
                    <h2 className="text-lg font-semibold mb-1">No exercises yet</h2>
                    <p className="text-sm text-muted-foreground mb-6">
                      Tap + to start your workout
                    </p>
                  </>
                )}
                <button
                  onClick={() => setPickerOpen(true)}
                  className="h-10 px-6 rounded-full bg-primary text-primary-foreground font-semibold text-sm"
                >
                  {isToday ? "Start with an exercise" : "Add First Exercise"}
                </button>
                {session?.attended ? (
                  <p className="mt-4 text-sm text-primary">
                    ✓ Gym day recorded{" "}
                    <button
                      onClick={() => setAttended.mutate({ date: attendedDate, attended: false })}
                      disabled={setAttended.isPending}
                      className="ml-1 underline text-muted-foreground"
                    >
                      Undo
                    </button>
                  </p>
                ) : (
                  <Button
                    onClick={() =>
                      setAttended.mutate(
                        { date: attendedDate, attended: true },
                        { onSuccess: () => showSuccessToast(showedUpMessage()) },
                      )
                    }
                    pending={setAttended.isPending}
                    variant="secondary"
                    className="mt-3 h-10 px-6 rounded-full active:bg-white/15"
                  >
                    Mark as gym day
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={filteredLogs?.map((l) => l.id) ?? []}
                strategy={verticalListSortingStrategy}
              >
                {filteredLogs?.map((log) => (
                  <SortableExerciseCard
                    key={log.id}
                    log={log}
                    onAddPlannedSet={() => handleOpenAddSet(log)}
                    onCompleteSet={(set) => handleOpenEditSet(log, set)}
                    onCompleteAllSets={() => handleCompleteAllSets(log)}
                    onDelete={() => setRemoveTarget(log)}
                    onReplace={(keepSets) => {
                      setReplaceKeepSets(keepSets);
                      setReplaceTarget(log);
                    }}
                    isSelected={selectedExerciseLogId === log.id}
                    onSelect={() => handleSelectExercise(log.id)}
                  />
                ))}
              </SortableContext>
            </DndContext>
          )}

          {pendingExerciseIds.map((exerciseId, index) => (
            <PendingExerciseCard key={`${exerciseId}-${index}`} exerciseId={exerciseId} />
          ))}

          {session?.exerciseLogs.some((l) => l.sets.some((s) => s.completed)) && (
            <Button
              variant="secondary"
              className="h-11 w-full rounded-full text-base"
              onClick={() => {
                rest.stop();
                setCompleteOpen(true);
              }}
            >
              <Flag className="mr-1.5 h-4 w-4" />
              Show summary
            </Button>
          )}
        </div>
      </div>

      {undoDelete && (
        <UndoToast
          key={undoDelete.set.id}
          message="Set deleted"
          onUndo={handleUndoDelete}
          onDismiss={dismissUndo}
        />
      )}
      {rest.running && (
        <RestTimer
          remaining={rest.remaining}
          total={rest.total}
          finished={rest.finished}
          onAdjust={rest.adjust}
          onStop={rest.stop}
        />
      )}
      <WorkoutCompleteSheet
        session={session ?? null}
        open={completeOpen}
        onOpenChange={setCompleteOpen}
      />
      {/* Adding needs to know whether the day already has a session. */}
      {!isLoading && (
        <FabAddExercise
          onFromList={() => setPickerOpen(true)}
          onFromDay={() => setFromDayOpen(true)}
          onGenerate={() => setGenerateOpen(true)}
          onAutoPlan={() => setAutoPlanOpen(true)}
        />
      )}

      <ExercisePickerSheet
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={handleAddExercise}
      />

      <AddFromDaySheet
        open={fromDayOpen}
        onOpenChange={setFromDayOpen}
        onAddExercises={handleAddMultipleExercises}
      />

      <AiGenerateSheet
        open={generateOpen}
        onOpenChange={setGenerateOpen}
      />

      <AiAutoPlanSheet
        open={autoPlanOpen}
        onOpenChange={setAutoPlanOpen}
        today={attendedDate}
      />

      <SetEntrySheet
        open={setEntryOpen}
        onOpenChange={setSetEntryOpen}
        exerciseLog={activeExerciseLog}
        targetSet={targetSet}
        onSave={handleSaveSet}
        onDelete={handleDeleteSet}
        // Edits and deletes are optimistic and close the sheet; only adds wait.
        isPending={addSet.isPending}
        isFutureDay={!!viewDate && viewDate > localDateString()}
        error={saveError}
        viewDate={viewDate}
      />

      <Dialog open={removeAllOpen} onOpenChange={setRemoveAllOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove all exercises?</DialogTitle>
            <DialogDescription>
              This deletes every exercise and set from this day. It can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRemoveAllOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                deleteExercise.reset();
                session?.exerciseLogs.forEach((log) => deleteExercise.mutate(log.id));
                rest.stop();
                setRemoveAllOpen(false);
              }}
            >
              Remove all
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!removeTarget}
        onOpenChange={(o) => !o && setRemoveTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {removeTarget?.exercise.name}?</DialogTitle>
            <DialogDescription>
              {removeTarget && removeTarget.sets.length > 0
                ? `This deletes the exercise and its ${removeTarget.sets.length} ${removeTarget.sets.length === 1 ? "set" : "sets"} from this day. It can't be undone.`
                : "This removes the exercise from this day."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRemoveTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (removeTarget) {
                  deleteExercise.reset();
                  deleteExercise.mutate(removeTarget.id);
                  // With no completed set left, there's nothing to rest from.
                  const stillTraining = session?.exerciseLogs.some(
                    (log) => log.id !== removeTarget.id && log.sets.some((s) => s.completed),
                  );
                  if (!stillTraining) rest.stop();
                }
                setRemoveTarget(null);
              }}
            >
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ExercisePickerSheet
        open={!!replaceTarget}
        onOpenChange={(o) => !o && setReplaceTarget(null)}
        onSelect={async (exerciseId) => {
          if (replaceTarget) {
            try {
              await handleReplaceExercise(replaceTarget.id, exerciseId, replaceKeepSets);
            } catch {
              // The mutation cache shows the error toast.
            }
            setReplaceTarget(null);
          }
        }}
        initialFilterGroup={replaceTarget?.exercise.muscleGroup}
        excludeExerciseIds={
          session?.exerciseLogs.map((log) => log.exercise.id) ?? []
        }
        title="Replace Exercise"
      />

      <CalendarSheet
        open={calendarOpen}
        onOpenChange={setCalendarOpen}
        onSelectDate={selectDate}
        selectedDate={viewDate}
      />

      <AiFeedbackSheet
        open={feedbackOpen}
        onOpenChange={setFeedbackOpen}
      />
    </>
  );
}

/** Shaped like exercise cards, while a day loads. */
function ExerciseCardSkeletons() {
  return (
    <div role="status" aria-label="Loading workout" className="space-y-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="bg-card rounded-xl p-2 space-y-1.5">
          <div className="flex items-center gap-3 pl-6">
            <Skeleton className="m-1 h-10 w-12 rounded-lg" />
            <Skeleton className="h-4 w-36" />
          </div>
          <div className="flex gap-2">
            {Array.from({ length: 3 }).map((_, j) => (
              <Skeleton key={j} className="h-11 w-16 rounded-lg" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function WorkoutPage() {
  return (
    <Suspense fallback={null}>
      <WorkoutProvider>
        <WorkoutPageContent />
      </WorkoutProvider>
    </Suspense>
  );
}
