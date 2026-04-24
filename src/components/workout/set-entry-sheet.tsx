"use client";

import { useEffect, useState } from "react";
import { YoutubeThumbnail } from "./youtube-thumbnail";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Minus, Plus, Trash2 } from "lucide-react";
import type { Difficulty, ExerciseLogWithDetails, ExerciseSet } from "@/types";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import { usePreviousSets } from "@/hooks/use-workout-session";

const DIFFICULTIES: { value: Difficulty; label: string; color: string }[] = [
  { value: "WARMUP", label: "WARMUP", color: "bg-blue-500" },
  { value: "EASY", label: "EASY", color: "bg-green-500" },
  { value: "NORMAL", label: "NORMAL", color: "bg-cyan" },
  { value: "HARD", label: "HARD", color: "bg-red-500" },
];

type BodyProps = {
  open: boolean;
  exerciseLog: ExerciseLogWithDetails;
  targetSet: ExerciseSet | null;
  onSave: (data: {
    setId?: string;
    weight: number;
    reps: number;
    difficulty?: Difficulty | null;
  }) => void;
  onDelete?: (setId: string) => void;
  onClose: () => void;
  isPending: boolean;
  isDeleting?: boolean;
  isFutureDay: boolean;
  viewDate?: string;
};

function SetEntryBody({
  open,
  exerciseLog,
  targetSet,
  onSave,
  onDelete,
  onClose,
  isPending,
  isDeleting,
  isFutureDay,
  viewDate,
}: BodyProps) {
  const isEditMode = targetSet != null;
  const timeBased = exerciseLog.exercise.isTimeBased ?? false;

  const { data: previous } = usePreviousSets(exerciseLog.exercise.id, viewDate);

  const [weight, setWeight] = useState(0);
  const [reps, setReps] = useState(10);
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);

  useEffect(() => {
    if (!open) return;

    if (isEditMode && targetSet) {
      setWeight(targetSet.weight ?? 0);
      setReps(targetSet.reps ?? 10);
      setDifficulty(targetSet.difficulty ?? null);
      return;
    }

    const completedSets = exerciseLog.sets.filter((s) => s.completed);
    const lastCompleted = completedSets[completedSets.length - 1];
    const previousLastSet = previous?.sets[previous.sets.length - 1];

    setWeight(lastCompleted?.weight ?? previousLastSet?.weight ?? 0);
    setReps(lastCompleted?.reps ?? previousLastSet?.reps ?? 10);
    setDifficulty(null);
  }, [open, exerciseLog, isEditMode, targetSet, previous]);

  const handleSave = (planned?: boolean) => {
    if (!planned && !difficulty) return;
    onSave({
      setId: targetSet?.id,
      weight,
      reps,
      difficulty: planned ? null : difficulty,
    });
  };

  return (
    <div className="space-y-6 px-4 pb-6">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground w-12">LB</span>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-full border-glass-border"
            onClick={() => setWeight(Math.max(0, weight - 5))}
          >
            <Minus className="h-4 w-4" />
          </Button>
          <input
            value={weight}
            onChange={(e) => setWeight(Number(e.target.value))}
            className="w-20 text-center font-mono text-2xl font-bold bg-transparent border-b border-cyan/30 focus:border-cyan outline-none"
          />
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-full border-glass-border"
            onClick={() => setWeight(weight + 1)}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground w-12">
          {timeBased ? "SEC" : "REP"}
        </span>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-full border-glass-border"
            onClick={() =>
              setReps(Math.max(timeBased ? 5 : 1, reps - (timeBased ? 5 : 1)))
            }
          >
            <Minus className="h-4 w-4" />
          </Button>
          <input
            value={reps}
            onChange={(e) => setReps(Number(e.target.value))}
            className="w-20 text-center font-mono text-2xl font-bold bg-transparent border-b border-cyan/30 focus:border-cyan outline-none"
          />
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-full border-glass-border"
            onClick={() => setReps(reps + (timeBased ? 5 : 1))}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {!isFutureDay && (
        <div className="flex gap-2 justify-center">
          {DIFFICULTIES.map((d) => (
            <button
              key={d.value}
              onClick={() =>
                setDifficulty(difficulty === d.value ? null : d.value)
              }
              className={cn(
                "px-3 py-1.5 rounded-full text-[11px] font-bold tracking-wide transition-all",
                difficulty === d.value
                  ? `${d.color} text-white`
                  : "bg-white/[0.05] text-muted-foreground hover:text-foreground",
              )}
            >
              {d.label}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-6 pt-2">
        <div className="flex gap-3">
          <Button
            variant="ghost"
            className="flex-1 text-muted-foreground"
            onClick={onClose}
          >
            CANCEL
          </Button>
          <Button
            className="flex-1 bg-cyan text-navy hover:bg-cyan/90 font-bold disabled:opacity-40"
            onClick={() => handleSave(!difficulty)}
            disabled={isPending}
          >
            {isPending
              ? "SAVING..."
              : difficulty
                ? isEditMode && targetSet?.completed
                  ? "SAVE"
                  : "COMPLETE SET"
                : "PLAN SET"}
          </Button>
        </div>
        {isEditMode && onDelete && (
          <Button
            variant="ghost"
            className="w-full text-red-400 hover:bg-red-400/10 hover:text-red-400 disabled:opacity-40"
            onClick={() => onDelete(targetSet.id)}
            disabled={isDeleting}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            {isDeleting ? "DELETING..." : "DELETE SET"}
          </Button>
        )}
      </div>
    </div>
  );
}

export function SetEntrySheet({
  open,
  onOpenChange,
  exerciseLog,
  targetSet,
  onSave,
  onDelete,
  isPending,
  isDeleting,
  isFutureDay = false,
  viewDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exerciseLog: ExerciseLogWithDetails | null;
  targetSet: ExerciseSet | null;
  onSave: (data: {
    setId?: string;
    weight: number;
    reps: number;
    difficulty?: Difficulty | null;
  }) => void;
  onDelete?: (setId: string) => void;
  isPending: boolean;
  isDeleting?: boolean;
  isFutureDay?: boolean;
  viewDate?: string;
}) {
  const isEditMode = targetSet != null;
  const nextSetNumber = exerciseLog
    ? exerciseLog.sets.filter((s) => s.completed).length + 1
    : 1;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="bg-navy-light border-glass-border rounded-t-2xl"
      >
        <SheetHeader className="pb-4">
          <SheetTitle className="text-foreground flex items-center gap-2">
            <YoutubeThumbnail
              thumbnailUrl={exerciseLog?.exercise.thumbnailUrl}
              alt={exerciseLog?.exercise.name ?? ""}
              containerClassName="flex items-center justify-center rounded"
              className="w-6 h-6 rounded object-cover"
              ringClassName={
                exerciseLog?.exercise.muscleGroup
                  ? MUSCLE_GROUP_CONFIG[exerciseLog.exercise.muscleGroup]
                      ?.ringColor
                  : undefined
              }
            />
            Set #{isEditMode ? targetSet.setNumber : nextSetNumber} -{" "}
            {exerciseLog?.exercise.name}
          </SheetTitle>
        </SheetHeader>

        {exerciseLog && (
          <SetEntryBody
            open={open}
            exerciseLog={exerciseLog}
            targetSet={targetSet}
            onSave={onSave}
            onDelete={onDelete}
            onClose={() => onOpenChange(false)}
            isPending={isPending}
            isDeleting={isDeleting}
            isFutureDay={isFutureDay}
            viewDate={viewDate}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
