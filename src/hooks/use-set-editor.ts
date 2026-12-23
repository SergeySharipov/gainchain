"use client";

import { useCallback, useRef, useState } from "react";
import { useWorkout } from "@/context/workout-context";
import type { useRestTimer } from "@/hooks/use-rest-timer";
import { showErrorToast, showSuccessToast } from "@/lib/toast";
import { showedUpMessage } from "@/lib/win";
import type { Difficulty, ExerciseLogWithDetails, ExerciseSet } from "@/types";

type SetInput = {
  setId?: string;
  weight: number;
  reps: number;
  difficulty?: Difficulty | null;
};

/**
 * Logging sets on the workout screen: the set sheet's state, saving and
 * deleting from it, undoing a delete, and the rest timer each of them moves.
 */
export function useSetEditor({
  isToday,
  rest,
}: {
  isToday: boolean;
  rest: Pick<ReturnType<typeof useRestTimer>, "start" | "stop" | "finished">;
}) {
  const { session, addSet, updateSet, deleteSet } = useWorkout();
  const [open, setOpen] = useState(false);
  // Kept while the sheet closes, so its content doesn't vanish mid-animation.
  const [exerciseLog, setExerciseLog] = useState<ExerciseLogWithDetails | null>(null);
  /** The set being edited; null when adding one. */
  const [targetSet, setTargetSet] = useState<ExerciseSet | null>(null);
  const [openId, setOpenId] = useState(0);
  // The set whose completion started the running rest.
  const restingAfterRef = useRef<string | null>(null);
  const [undoable, setUndoable] = useState<{ exerciseLogId: string; set: ExerciseSet } | null>(null);
  // Undo re-adds the set at its old setNumber, so it must wait for the delete to land.
  const pendingDeleteRef = useRef<Promise<unknown> | null>(null);

  function openSheet(log: ExerciseLogWithDetails, set: ExerciseSet | null) {
    // A rest still running goes on: opening a set may be just a look. Completing
    // it starts the next rest. One already at zero has said what it had to.
    if (rest.finished) rest.stop();
    setExerciseLog(log);
    setTargetSet(set);
    addSet.reset();
    setOpenId((id) => id + 1);
    setOpen(true);
  }

  // The day's first completed set is the moment "I showed up" becomes true, so
  // acknowledge it then. A day already marked attended was acknowledged.
  // Asked before saving, since the set shows as completed right away; the
  // message itself waits for the save, which can still fail.
  function isFirstCompletedSet() {
    if (!session || session.attended) return false;
    return !session.exerciseLogs.some((l) => l.sets.some((s) => s.completed));
  }

  async function save({ setId, weight, reps, difficulty }: SetInput) {
    if (!exerciseLog) return;
    const completesSet = !!difficulty && !targetSet?.completed;
    const isFirst = completesSet && isFirstCompletedSet();
    const input = { exerciseLogId: exerciseLog.id, weight, reps, difficulty };

    if (setId) {
      // Optimistic: the set updates on screen right away. On failure it
      // rolls back and the mutation cache shows an error toast.
      setOpen(false);
      if (completesSet && isToday) {
        rest.start();
        restingAfterRef.current = setId;
      }
      try {
        await updateSet.mutateAsync({ ...input, setId });
      } catch {
        // The set is back to planned, so there's nothing to rest from, unless
        // another one was completed meanwhile.
        if (completesSet && restingAfterRef.current === setId) rest.stop();
        return;
      }
    } else {
      try {
        await addSet.mutateAsync(input);
      } catch {
        return; // Keep the sheet open: it shows the error and the user can retry.
      }
      setOpen(false);
      if (completesSet && isToday) {
        rest.start();
        restingAfterRef.current = null;
      }
    }

    if (isFirst) showSuccessToast(showedUpMessage());
  }

  async function completeAll(log: ExerciseLogWithDetails) {
    // One saved without reps can't be completed as it is; it stays planned.
    const planned = log.sets.filter((s) => !s.completed && s.reps);
    const isFirst = isFirstCompletedSet();
    const saves = await Promise.allSettled(
      planned.map((set) =>
        updateSet.mutateAsync({
          exerciseLogId: log.id,
          setId: set.id,
          weight: set.weight ?? 0,
          reps: set.reps ?? 0,
          difficulty: "NORMAL",
        }),
      ),
    );
    // Failed ones roll back with an error toast; one saved is enough to count.
    if (isFirst && saves.some((s) => s.status === "fulfilled")) showSuccessToast(showedUpMessage());
  }

  function remove(setId: string) {
    if (!exerciseLog) return;
    const removed = exerciseLog.sets.find((s) => s.id === setId);
    // Optimistic: the set disappears right away; on failure it comes back
    // with an error toast, and the undo offer goes away.
    pendingDeleteRef.current = deleteSet
      .mutateAsync({ exerciseLogId: exerciseLog.id, setId })
      .catch(() => setUndoable(null));
    if (removed) setUndoable({ exerciseLogId: exerciseLog.id, set: removed });
    setOpen(false);
  }

  async function undoRemove() {
    if (!undoable) return;
    const { exerciseLogId, set } = undoable;
    setUndoable(null);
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
  }

  return {
    openSheet,
    completeAll,
    /** The deleted set that can still be brought back. */
    removedSet: undoable?.set ?? null,
    undoRemove,
    // Stable, since the undo toast's timer may restart when it changes.
    dismissUndo: useCallback(() => setUndoable(null), []),
    /** Props for SetEntrySheet. */
    sheet: {
      open,
      openId,
      onOpenChange: setOpen,
      exerciseLog,
      targetSet,
      onSave: save,
      onDelete: remove,
      // Edits and deletes are optimistic and close the sheet; only adds wait.
      isPending: addSet.isPending,
      error: addSet.error != null ? "Not saved. Check your connection and try again." : null,
    },
  };
}
