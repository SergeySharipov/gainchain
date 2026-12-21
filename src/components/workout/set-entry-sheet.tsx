"use client";

import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { NumberPad, applyPadKey } from "@/components/ui/number-pad";
import { Minus, Plus, Trash2 } from "lucide-react";
import type { Difficulty, ExerciseLogWithDetails, ExerciseSet } from "@/types";
import { usePreviousSets } from "@/hooks/use-workout-session";
import { useExerciseSetting, useSaveExerciseSetting } from "@/hooks/use-exercises";
import { localDateString } from "@/lib/date";
import {
  ALTERNATING_HINT,
  REPS_CAPTION,
  WEIGHT_CAPTION,
  allowsStartingWeight,
} from "@/lib/load-type";
import { usesBarbell } from "@/lib/plates";
import { showErrorToast } from "@/lib/toast";
import { PlateGuide } from "@/components/workout/plate-guide";

/** `start` is the empty bar or machine; `weight` is what's added to it. */
type Field = "weight" | "reps" | "start";

// Text being typed into the active field. `fresh` means the next digit
// replaces the value instead of appending, like a selected input.
type Entry = { field: Field; text: string; fresh: boolean };

const MAX_DIGITS: Record<Field, number> = { weight: 4, reps: 3, start: 4 };

const round2 = (n: number) => Math.round(n * 100) / 100;

function ValueButton({
  label,
  display,
  active,
  onClick,
}: {
  label: string;
  display: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`${label}: ${display || "0"}`}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex w-20 items-center justify-center border-b tabular-nums text-2xl font-bold transition-colors focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-primary",
        active ? "border-primary text-primary" : "border-primary/30 text-foreground",
      )}
    >
      {display || <span className="text-muted-foreground">0</span>}
      {active && (
        <span aria-hidden className="ml-0.5 h-6 w-0.5 animate-pulse bg-primary" />
      )}
    </button>
  );
}

function RowLabel({ unit, caption }: { unit: string; caption?: string | null }) {
  return (
    <span className="flex w-24 flex-col text-sm text-muted-foreground">
      {unit}
      {caption && <span className="text-xs leading-tight">{caption}</span>}
    </span>
  );
}

/** Pounds per tap of the weight buttons, matching the 1-rep step. The number pad does bigger jumps. */
const WEIGHT_STEP = 1;

const DIFFICULTIES: { value: Difficulty; label: string; color: string }[] = [
  { value: "WARMUP", label: "Warmup", color: "bg-muted-foreground" },
  { value: "NORMAL", label: "Normal", color: "bg-primary" },
  { value: "HARD", label: "Hard", color: "bg-destructive" },
];

type BodyProps = {
  exerciseLog: ExerciseLogWithDetails;
  /** The user's empty bar or machine for this exercise, in pounds. */
  savedStart: number;
  onSaveStart: (startingWeight: number) => void;
  targetSet: ExerciseSet | null;
  /** The completed set in the same position last session, if any. */
  lastTimeSet?: ExerciseSet;
  onSave: (data: {
    setId?: string;
    weight: number;
    reps: number;
    difficulty?: Difficulty | null;
  }) => void;
  onDelete?: (setId: string) => void;
  isPending: boolean;
  isFutureDay: boolean;
  error?: string | null;
};

function SetEntryBody({
  exerciseLog,
  savedStart,
  onSaveStart,
  targetSet,
  lastTimeSet,
  onSave,
  onDelete,
  isPending,
  isFutureDay,
  error,
}: BodyProps) {
  const isEditMode = targetSet != null;
  const timeBased = exerciseLog.exercise.isTimeBased ?? false;
  // Sessions cached before load types existed have none.
  const loadType = exerciseLog.exercise.loadType ?? "TOTAL";
  const canHaveStart = allowsStartingWeight(loadType);

  const lastSet = [...exerciseLog.sets]
    .sort((a, b) => a.setNumber - b.setNumber)
    .at(-1);

  // A new set starts from today's last set, or else from last session's.
  const startFrom = targetSet ?? lastSet ?? lastTimeSet;
  // `weight` is always the total, as sets store it; the screen shows what's
  // added to the starting weight, so a late-loading setting changes nothing saved.
  const [weight, setWeight] = useState(() => startFrom?.weight ?? 0);
  const [editedStart, setEditedStart] = useState<number | null>(null);
  const start = canHaveStart ? (editedStart ?? savedStart) : 0;
  const added = Math.max(0, round2(weight - start));
  const setAdded = (n: number) => setWeight(round2(start + n));
  const setStart = (n: number) => {
    setEditedStart(n);
    setWeight(round2(n + added));
  };
  const [reps, setReps] = useState(() => startFrom?.reps ?? 10);
  // Completing is the usual case, so it is one tap: Normal is pre-picked.
  // Future days can only plan.
  const [difficulty, setDifficulty] = useState<Difficulty | null>(() =>
    targetSet?.difficulty ?? (isFutureDay ? null : "NORMAL")
  );
  const canPlan = !isFutureDay && !targetSet?.completed;
  // One more rep (5 seconds) at last time's weight, unless it's already filled in.
  const beat =
    lastTimeSet && !targetSet?.completed && !isFutureDay && (lastTimeSet.reps ?? 0) > 0
      ? { weight: lastTimeSet.weight ?? 0, reps: (lastTimeSet.reps ?? 0) + (timeBased ? 5 : 1) }
      : null;

  const [entry, setEntry] = useState<Entry | null>(null);

  const valueOf = (field: Field) =>
    field === "weight" ? added : field === "reps" ? reps : start;
  const setValueOf = (field: Field, n: number) =>
    (field === "weight" ? setAdded : field === "reps" ? setReps : setStart)(n);

  // −/+ while the pad is open restart typing from the stepped value.
  const step = (field: Field, n: number) => {
    setValueOf(field, n);
    setEntry((e) =>
      e?.field === field ? { field, text: String(n), fresh: true } : e,
    );
  };

  const toggleField = (field: Field) =>
    setEntry((e) =>
      e?.field === field
        ? null
        : { field, text: String(valueOf(field)), fresh: true },
    );

  const pressKey = (key: string) => {
    if (!entry) return;
    const text = applyPadKey(entry.text, entry.fresh, key, {
      allowDecimal: entry.field !== "reps",
      maxDigits: MAX_DIGITS[entry.field],
    });
    if (text === null) return;
    setEntry({ ...entry, text, fresh: false });
    setValueOf(entry.field, Number(text) || 0);
  };

  const display = (field: Field) =>
    entry?.field === field ? entry.text : String(valueOf(field));

  const handleSave = (planned?: boolean) => {
    if (!planned && !difficulty) return;
    if (start !== savedStart) onSaveStart(start);
    onSave({
      setId: targetSet?.id,
      weight,
      reps,
      difficulty: planned ? null : difficulty,
    });
  };

  return (
    <div className="space-y-6 px-4 pb-6">
      {lastTimeSet && (
        <div className="-mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <p>
            Last time:{" "}
            <span className="tabular-nums text-foreground">
              {lastTimeSet.weight ? `${lastTimeSet.weight} lb × ` : ""}
              {lastTimeSet.reps ?? 0}
              {timeBased ? "s" : ""}
            </span>
          </p>
          {beat && !(weight === beat.weight && reps === beat.reps) && (
            <button
              type="button"
              onClick={() => {
                setWeight(beat.weight);
                setReps(beat.reps);
                setEntry(null);
              }}
              className="rounded-full border border-primary/40 px-2.5 py-1 font-medium text-primary hover:bg-primary/10"
              aria-label={`Fill in ${beat.weight ? `${beat.weight} pounds, ` : ""}${beat.reps}${timeBased ? " seconds" : " reps"} to beat last time`}
            >
              Beat it:{" "}
              <span className="tabular-nums">
                {beat.weight ? `${beat.weight} lb × ` : ""}
                {beat.reps}
                {timeBased ? "s" : ""}
              </span>
            </button>
          )}
        </div>
      )}
      <div className="flex items-center justify-between">
        <RowLabel
          unit="LB"
          caption={start > 0 ? "added" : WEIGHT_CAPTION[loadType]}
        />
        <div className="flex items-center gap-3">
          <ValueButton
            label={start > 0 ? "Added weight in pounds" : `Weight in pounds, ${WEIGHT_CAPTION[loadType]}`}
            display={display("weight")}
            active={entry?.field === "weight"}
            onClick={() => toggleField("weight")}
          />
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-full border-border"
            aria-label="Decrease weight"
            onClick={() => step("weight", Math.max(0, round2(added - WEIGHT_STEP)))}
          >
            <Minus className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-full border-border"
            aria-label="Increase weight"
            onClick={() => step("weight", round2(added + WEIGHT_STEP))}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {canHaveStart && (start > 0 || entry?.field === "start" ? (
        <div className="-mt-3 space-y-1">
          <div className="flex items-center justify-between">
            <RowLabel unit="START" caption="bar or machine" />
            <div className="flex items-center gap-3">
              <ValueButton
                label="Starting weight in pounds, bar or machine"
                display={display("start")}
                active={entry?.field === "start"}
                onClick={() => toggleField("start")}
              />
              {/* Lines up with the steppers above. */}
              <span aria-hidden className="w-[92px]" />
            </div>
          </div>
          <p className="text-right text-xs text-muted-foreground" aria-live="polite">
            Total{" "}
            <span className="font-semibold tabular-nums text-foreground">{weight} lb</span>
            {editedStart !== null && editedStart !== savedStart && " · saved for next time"}
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setEntry({ field: "start", text: "0", fresh: true })}
          className="-mt-3 block w-full text-right text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          Bar or machine weighs something empty?
        </button>
      ))}

      {/* The number pad needs the room, so only the text stays while typing. */}
      {usesBarbell(exerciseLog.exercise.name) && (
        <PlateGuide weight={weight} bar={start} drawing={!entry} />
      )}

      <div className="flex items-center justify-between">
        <RowLabel
          unit={timeBased ? "SEC" : "REP"}
          caption={timeBased ? null : REPS_CAPTION[loadType]}
        />
        <div className="flex items-center gap-3">
          <ValueButton
            label={timeBased ? "Seconds" : "Reps"}
            display={display("reps")}
            active={entry?.field === "reps"}
            onClick={() => toggleField("reps")}
          />
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-full border-border"
            aria-label={timeBased ? "Decrease seconds" : "Decrease reps"}
            onClick={() =>
              step(
                "reps",
                Math.max(timeBased ? 5 : 1, reps - (timeBased ? 5 : 1)),
              )
            }
          >
            <Minus className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-full border-border"
            aria-label={timeBased ? "Increase seconds" : "Increase reps"}
            onClick={() => step("reps", reps + (timeBased ? 5 : 1))}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>
      {loadType === "PER_DUMBBELL" && !timeBased && (
        <p className="-mt-3 text-right text-xs text-muted-foreground">{ALTERNATING_HINT}</p>
      )}

      {entry && (
        <NumberPad
          allowDecimal={entry.field !== "reps"}
          onKey={pressKey}
          onDone={() => setEntry(null)}
        />
      )}

      {!isFutureDay && (
        <div className="flex gap-2 justify-center">
          {DIFFICULTIES.map((d) => (
            <button
              key={d.value}
              type="button"
              onClick={() =>
                setDifficulty(difficulty === d.value ? null : d.value)
              }
              className={cn(
                "h-9 px-4 rounded-full text-sm font-semibold transition-all",
                difficulty === d.value
                  ? `${d.color} text-primary-foreground`
                  : "bg-secondary text-muted-foreground hover:text-foreground",
              )}
            >
              {d.label}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive text-center">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-3 pt-2">
        <Button
          className="h-12 w-full rounded-full bg-primary text-base text-primary-foreground hover:bg-primary/90 font-bold disabled:opacity-40"
          onClick={() => handleSave(!difficulty)}
          disabled={isPending}
        >
          {isPending
            ? "Saving…"
            : difficulty
              ? isEditMode && targetSet?.completed
                ? "Save"
                : "Complete set"
              : "Plan set"}
        </Button>
        {canPlan && difficulty && (
          <Button
            variant="ghost"
            className="w-full text-muted-foreground"
            onClick={() => handleSave(true)}
            disabled={isPending}
          >
            Save as planned
          </Button>
        )}
        {isEditMode && onDelete && (
          <Button
            variant="ghost"
            className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
            onClick={() => onDelete(targetSet.id)}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete set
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
  isFutureDay = false,
  error,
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
  isFutureDay?: boolean;
  error?: string | null;
  viewDate?: string;
}) {
  const isEditMode = targetSet != null;
  const sets = exerciseLog?.sets ?? [];
  // The server numbers a new set one past the highest existing number.
  const nextSetNumber = Math.max(0, ...sets.map((s) => s.setNumber)) + 1;
  // Same query and key as the exercise card, so this is normally cached.
  const { data: previous } = usePreviousSets(
    exerciseLog?.exercise.id ?? "",
    viewDate ?? localDateString(),
  );
  const position = isEditMode
    ? [...sets].sort((a, b) => a.setNumber - b.setNumber).findIndex((s) => s.id === targetSet.id)
    : sets.length;
  const candidate = position >= 0 ? previous?.sets[position] : undefined;
  const exerciseId = exerciseLog?.exercise.id ?? "";
  const { data: setting } = useExerciseSetting(exerciseId || undefined);
  const saveSetting = useSaveExerciseSetting(exerciseId);
  const lastTimeSet = candidate?.completed ? candidate : undefined;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom">
        <SheetHeader className="pb-4">
          <SheetTitle className="text-foreground">
            Set {isEditMode ? targetSet.setNumber : nextSetNumber} · {exerciseLog?.exercise.name}
          </SheetTitle>
        </SheetHeader>

        {exerciseLog && (
          <SetEntryBody
            key={open ? (targetSet?.id ?? "new") : "closed"}
            exerciseLog={exerciseLog}
            savedStart={setting?.startingWeight ?? 0}
            onSaveStart={(startingWeight) =>
              saveSetting.mutate(
                { startingWeight },
                { onError: () => showErrorToast("Couldn't save the starting weight") },
              )
            }
            targetSet={targetSet}
            lastTimeSet={lastTimeSet}
            onSave={onSave}
            onDelete={onDelete}
            isPending={isPending}
            isFutureDay={isFutureDay}
            error={error}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
