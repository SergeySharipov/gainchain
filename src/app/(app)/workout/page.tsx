"use client";

import { Suspense, useState } from "react";
import { Flag } from "lucide-react";
import { LoadError } from "@/components/layout/load-error";
import { WeekLine } from "@/components/streak/week-summary";
import { Button } from "@/components/ui/button";
import { AddFromDaySheet } from "@/components/workout/add-from-day-sheet";
import { AiAdviceSheet } from "@/components/workout/ai-advice-sheet";
import { AiAutoPlanSheet } from "@/components/workout/ai-auto-plan-sheet";
import { AiFeedbackSheet } from "@/components/workout/ai-feedback-sheet";
import { AiGenerateSheet } from "@/components/workout/ai-generate-sheet";
import { CalendarSheet } from "@/components/workout/calendar-sheet";
import { ConfirmRemoveDialog } from "@/components/workout/confirm-remove-dialog";
import { EmptyDay } from "@/components/workout/empty-day";
import { ExerciseCardSkeletons } from "@/components/workout/exercise-card-skeletons";
import { ExercisePickerSheet } from "@/components/workout/exercise-picker-sheet";
import { FabAddExercise } from "@/components/workout/fab-add-exercise";
import { MuscleCoverage } from "@/components/workout/muscle-coverage";
import { MuscleGroupTabs } from "@/components/workout/muscle-group-tabs";
import { PendingExerciseCard } from "@/components/workout/pending-exercise-card";
import { RestTimer } from "@/components/workout/rest-timer";
import { SessionSummary } from "@/components/workout/session-summary";
import { SetEntrySheet } from "@/components/workout/set-entry-sheet";
import {
  SortableExerciseCard,
  SortableExerciseList,
} from "@/components/workout/sortable-exercise-list";
import { UndoToast } from "@/components/workout/undo-toast";
import { WorkoutCompleteSheet } from "@/components/workout/workout-complete-sheet";
import { WorkoutHeader } from "@/components/workout/workout-header";
import { WorkoutProvider, useWorkout } from "@/context/workout-context";
import { useHorizontalSwipe } from "@/hooks/use-horizontal-swipe";
import { useRestTimer } from "@/hooks/use-rest-timer";
import { useSelectedExercise } from "@/hooks/use-selected-exercise";
import { useSetEditor } from "@/hooks/use-set-editor";
import { useSlideIn } from "@/hooks/use-slide-in";
import { localDateString, parseDateOnlyLocal } from "@/lib/date";
import type { MusclePart } from "@/lib/muscle-parts";
import { cn } from "@/lib/utils";
import type { ExerciseLogWithDetails, MuscleGroup } from "@/types";

/** The sheets and dialogs that need nothing but to be opened; one shows at a time. */
type SheetName =
  | "picker"
  | "fromDay"
  | "generate"
  | "autoPlan"
  | "calendar"
  | "feedback"
  | "advice"
  | "complete"
  | "removeAll";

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
    deleteExercise,
  } = useWorkout();
  const today = localDateString();
  const date = viewDate ?? today;
  const isToday = date === today;

  const rest = useRestTimer();
  const setEditor = useSetEditor({ isToday, rest });
  const selectedExercise = useSelectedExercise();
  const slideIn = useSlideIn(date);
  // Swiping left goes to the next day, right to the previous one.
  const swipe = useHorizontalSwipe((direction) => {
    const day = parseDateOnlyLocal(date);
    day.setDate(day.getDate() + (direction === "left" ? 1 : -1));
    selectDate(localDateString(day));
  });

  const [openSheet, setOpenSheet] = useState<SheetName | null>(null);
  /** The muscle part the exercise picker opens on; null for all exercises. */
  const [pickerPart, setPickerPart] = useState<MusclePart | null>(null);
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | null>(null);
  const [removeTarget, setRemoveTarget] = useState<ExerciseLogWithDetails | null>(null);
  const [replacement, setReplacement] = useState<{
    log: ExerciseLogWithDetails;
    keepSets: boolean;
  } | null>(null);

  const sheetProps = (name: SheetName) => ({
    open: openSheet === name,
    // A sheet that closes late mustn't take down the one opened after it.
    onOpenChange: (open: boolean) =>
      setOpenSheet((current) => (open ? name : current === name ? null : current)),
  });

  const openPicker = (part: MusclePart | null) => {
    setPickerPart(part);
    setOpenSheet("picker");
  };

  const logs = session?.exerciseLogs ?? [];
  const muscleGroups = [...new Set(logs.map((log) => log.exercise.muscleGroup))];
  // Filtering a few cards isn't worth a row of tabs.
  const showMuscleTabs = muscleGroups.length >= 3;
  // Ignore a filter left over after the tabs hide or its group's last exercise goes.
  const activeFilter =
    showMuscleTabs && muscleFilter && muscleGroups.includes(muscleFilter) ? muscleFilter : null;
  const visibleLogs = activeFilter
    ? logs.filter((log) => log.exercise.muscleGroup === activeFilter)
    : logs;
  const isEmptyDay = logs.length === 0 && pendingExerciseIds.length === 0;

  function removeAll() {
    logs.forEach((log) => deleteExercise.mutate(log.id));
    rest.stop();
  }

  function removeExercise(target: ExerciseLogWithDetails) {
    deleteExercise.mutate(target.id);
    // With no completed set left, there's nothing to rest from.
    const stillTraining = logs.some(
      (log) => log.id !== target.id && log.sets.some((s) => s.completed),
    );
    if (!stillTraining) rest.stop();
  }

  async function replaceExercise(exerciseId: string) {
    if (!replacement) return;
    try {
      await handleReplaceExercise(replacement.log.id, exerciseId, replacement.keepSets);
    } catch {
      // The mutation cache shows the error toast.
    }
    setReplacement(null);
  }

  if (isError && !session) {
    return (
      <LoadError
        title="Couldn't load this day"
        description="Your workout is safe. Check your connection and try again."
        onRetry={refetch}
      />
    );
  }

  return (
    <>
      <WorkoutHeader
        onCalendarClick={() => setOpenSheet("calendar")}
        onAiFeedbackClick={() => setOpenSheet("feedback")}
        // Advice can only change a workout that isn't over yet.
        onAskClick={logs.length > 0 && date >= today ? () => setOpenSheet("advice") : undefined}
        onGoToToday={() => selectDate(localDateString())}
        onRemoveAll={logs.length > 0 ? () => setOpenSheet("removeAll") : undefined}
        viewDate={viewDate}
        restDuration={rest.duration}
        onRestDurationChange={rest.setDuration}
      />
      <SessionSummary session={session} />
      {/* An empty today shows the habit card, which says the same with more. */}
      {!(isToday && isEmptyDay) && <WeekLine />}

      {showMuscleTabs && (
        <MuscleGroupTabs
          active={activeFilter}
          onChange={setMuscleFilter}
          activeMuscleGroups={muscleGroups}
        />
      )}

      {/* Clips the slide-in, which would otherwise make the page scroll sideways. */}
      <div className="overflow-x-clip" {...swipe}>
        {/* Bottom padding clears the add FAB and rest timer, which float above the nav. */}
        <div key={date} className={cn("px-4 space-y-3 pb-[5.5rem] min-h-[50vh]", slideIn)}>
          {isLoading ? (
            <ExerciseCardSkeletons />
          ) : isEmptyDay ? (
            <EmptyDay
              date={date}
              isToday={isToday}
              isFutureDay={date > today}
              attended={session?.attended ?? false}
              onOpenPicker={() => openPicker(null)}
              onAddExercises={handleAddMultipleExercises}
            />
          ) : (
            <SortableExerciseList
              allIds={logs.map((log) => log.id)}
              visibleIds={visibleLogs.map((log) => log.id)}
              onReorder={handleReorderExercises}
            >
              {visibleLogs.map((log) => (
                <SortableExerciseCard
                  key={log.id}
                  log={log}
                  onAddPlannedSet={() => setEditor.openSheet(log, null)}
                  onCompleteSet={(set) => setEditor.openSheet(log, set)}
                  onCompleteAllSets={() => setEditor.completeAll(log)}
                  onDelete={() => setRemoveTarget(log)}
                  onReplace={(keepSets) => setReplacement({ log, keepSets })}
                  isSelected={selectedExercise.selectedId === log.id}
                  onSelect={() => selectedExercise.toggle(log.id)}
                />
              ))}
            </SortableExerciseList>
          )}

          {pendingExerciseIds.map((exerciseId, index) => (
            <PendingExerciseCard key={`${exerciseId}-${index}`} exerciseId={exerciseId} />
          ))}

          <MuscleCoverage logs={logs} date={date} isToday={isToday} onPickPart={openPicker} />

          {logs.some((log) => log.sets.some((s) => s.completed)) && (
            <Button
              variant="secondary"
              className="h-11 w-full rounded-full text-base"
              onClick={() => {
                rest.stop();
                setOpenSheet("complete");
              }}
            >
              <Flag className="mr-1.5 h-4 w-4" />
              Show summary
            </Button>
          )}
        </div>
      </div>

      {setEditor.removedSet && (
        <UndoToast
          key={setEditor.removedSet.id}
          message="Set deleted"
          onUndo={setEditor.undoRemove}
          onDismiss={setEditor.dismissUndo}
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
      {/* Adding needs to know whether the day already has a session. */}
      {!isLoading && (
        <FabAddExercise
          onFromList={() => openPicker(null)}
          onFromDay={() => setOpenSheet("fromDay")}
          onGenerate={() => setOpenSheet("generate")}
          onAutoPlan={() => setOpenSheet("autoPlan")}
        />
      )}

      <SetEntrySheet {...setEditor.sheet} isFutureDay={date > today} viewDate={viewDate} />
      <WorkoutCompleteSheet {...sheetProps("complete")} session={session} />
      <ExercisePickerSheet
        {...sheetProps("picker")}
        onSelect={handleAddExercise}
        initialFilterPart={pickerPart}
      />
      <AddFromDaySheet {...sheetProps("fromDay")} onAddExercises={handleAddMultipleExercises} />
      <AiGenerateSheet {...sheetProps("generate")} />
      <AiAutoPlanSheet {...sheetProps("autoPlan")} today={date} />
      <AiFeedbackSheet {...sheetProps("feedback")} />
      {/* Keyed by day: an answer is about one day's workout. */}
      <AiAdviceSheet key={`advice-${date}`} {...sheetProps("advice")} date={date} />
      <CalendarSheet
        {...sheetProps("calendar")}
        onSelectDate={selectDate}
        selectedDate={viewDate}
      />
      <ExercisePickerSheet
        open={!!replacement}
        onOpenChange={(open) => !open && setReplacement(null)}
        onSelect={replaceExercise}
        initialFilterGroup={replacement?.log.exercise.muscleGroup}
        excludeExerciseIds={logs.map((log) => log.exercise.id)}
        title="Replace Exercise"
      />

      <ConfirmRemoveDialog
        {...sheetProps("removeAll")}
        title="Remove all exercises?"
        description="This deletes every exercise and set from this day. It can't be undone."
        confirmLabel="Remove all"
        onConfirm={removeAll}
      />
      <ConfirmRemoveDialog
        open={!!removeTarget}
        onOpenChange={(open) => !open && setRemoveTarget(null)}
        title={`Remove ${removeTarget?.exercise.name ?? ""}?`}
        description={removeDescription(removeTarget?.sets.length ?? 0)}
        confirmLabel="Remove"
        onConfirm={() => removeTarget && removeExercise(removeTarget)}
      />
    </>
  );
}

function removeDescription(setCount: number): string {
  if (setCount === 0) return "This removes the exercise from this day.";
  const sets = `${setCount} ${setCount === 1 ? "set" : "sets"}`;
  return `This deletes the exercise and its ${sets} from this day. It can't be undone.`;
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
