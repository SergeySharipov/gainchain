"use client";

import { useRef, useState, type MouseEvent, type RefObject } from "react";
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

const DIFFICULTIES: { value: Difficulty; label: string; color: string }[] = [
  { value: "WARMUP", label: "WARMUP", color: "bg-blue-500" },
  { value: "EASY", label: "EASY", color: "bg-green-500" },
  { value: "NORMAL", label: "NORMAL", color: "bg-cyan" },
  { value: "HARD", label: "HARD", color: "bg-red-500" },
];

// Tapping a button normally moves focus off the input, which dismisses the
// on-screen keyboard. Cancelling mousedown keeps focus (and the keyboard)
// on the field while the click still fires.
const keepInputFocus = (e: MouseEvent) => e.preventDefault();

type BodyProps = {
  weightInputRef: RefObject<HTMLInputElement | null>;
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
  error?: string | null;
};

function SetEntryBody({
  weightInputRef,
  exerciseLog,
  targetSet,
  onSave,
  onDelete,
  onClose,
  isPending,
  isDeleting,
  isFutureDay,
  error,
}: BodyProps) {
  const isEditMode = targetSet != null;
  const timeBased = exerciseLog.exercise.isTimeBased ?? false;

  const lastSet = [...exerciseLog.sets]
    .sort((a, b) => a.setNumber - b.setNumber)
    .at(-1);

  const [weight, setWeight] = useState(() =>
    targetSet ? (targetSet.weight ?? 0) : (lastSet?.weight ?? 0)
  );
  // Raw text so partial input like "12." or "0.5" isn't clobbered while typing.
  const [weightText, setWeightText] = useState<string | null>(null);
  const changeWeight = (n: number) => {
    setWeightText(null);
    setWeight(n);
  };
  const [reps, setReps] = useState(() =>
    targetSet ? (targetSet.reps ?? 10) : (lastSet?.reps ?? 10)
  );
  const [difficulty, setDifficulty] = useState<Difficulty | null>(() =>
    targetSet ? (targetSet.difficulty ?? null) : null
  );

  const repsInputRef = useRef<HTMLInputElement>(null);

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
          <input
            ref={weightInputRef}
            value={weightText ?? weight}
            inputMode="decimal"
            enterKeyHint="next"
            aria-label="Weight in pounds"
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => {
              if (e.key === "Enter") repsInputRef.current?.focus();
            }}
            onChange={(e) => {
              const text = e.target.value.replace(",", ".");
              if (text !== "" && !/^\d*\.?\d*$/.test(text)) return;
              setWeightText(text);
              const n = Number(text);
              setWeight(Number.isNaN(n) ? 0 : n);
            }}
            onBlur={() => setWeightText(null)}
            className="w-20 text-center font-mono text-2xl font-bold bg-transparent border-b border-cyan/30 focus:border-cyan outline-none"
          />
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-full border-glass-border"
            onMouseDown={keepInputFocus}
            aria-label="Decrease weight"
            onClick={() => changeWeight(Math.max(0, weight - 1))}
          >
            <Minus className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-full border-glass-border"
            onMouseDown={keepInputFocus}
            aria-label="Increase weight"
            onClick={() => changeWeight(weight + 1)}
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
          <input
            ref={repsInputRef}
            value={reps}
            inputMode="numeric"
            enterKeyHint="done"
            aria-label={timeBased ? "Seconds" : "Reps"}
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (!Number.isNaN(n)) setReps(n);
            }}
            className="w-20 text-center font-mono text-2xl font-bold bg-transparent border-b border-cyan/30 focus:border-cyan outline-none"
          />
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-full border-glass-border"
            onMouseDown={keepInputFocus}
            aria-label={timeBased ? "Decrease seconds" : "Decrease reps"}
            onClick={() =>
              setReps(Math.max(timeBased ? 5 : 1, reps - (timeBased ? 5 : 1)))
            }
          >
            <Minus className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-full border-glass-border"
            onMouseDown={keepInputFocus}
            aria-label={timeBased ? "Increase seconds" : "Increase reps"}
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
              type="button"
              onMouseDown={keepInputFocus}
              onClick={() =>
                setDifficulty(difficulty === d.value ? null : d.value)
              }
              className={cn(
                "px-3 py-1.5 rounded-full text-[11px] font-bold tracking-wide transition-all",
                difficulty === d.value
                  ? `${d.color} text-navy`
                  : "bg-white/[0.05] text-muted-foreground hover:text-foreground",
              )}
            >
              {d.label}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-400 text-center">
          {error}
        </p>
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
  error,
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
  error?: string | null;
  viewDate?: string;
}) {
  const isEditMode = targetSet != null;
  const weightInputRef = useRef<HTMLInputElement>(null);
  const nextSetNumber = exerciseLog
    ? exerciseLog.sets.filter((s) => s.completed).length + 1
    : 1;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" initialFocus={weightInputRef}>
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
            key={open ? (targetSet?.id ?? "new") : "closed"}
            weightInputRef={weightInputRef}
            exerciseLog={exerciseLog}
            targetSet={targetSet}
            onSave={onSave}
            onDelete={onDelete}
            onClose={() => onOpenChange(false)}
            isPending={isPending}
            isDeleting={isDeleting}
            isFutureDay={isFutureDay}
            error={error}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
