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
import { NumberPad, PadValue, applyPadKey } from "@/components/ui/number-pad";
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
import { plateSetup } from "@/lib/plates";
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
  fresh,
  onClick,
}: {
  label: string;
  display: string;
  active: boolean;
  fresh: boolean;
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
      <PadValue text={display} active={active} fresh={fresh} />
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
  // Null, a set with no weight yet, is the starting weight alone: a 45 lb bar
  // with nothing added is 45 lb, not 0. A completed set shows what it saved.
  const [enteredWeight, setWeight] = useState<number | null>(() =>
    targetSet?.completed ? (targetSet.weight ?? 0) : startFrom?.weight || null,
  );
  const [editedStart, setEditedStart] = useState<number | null>(null);
  const start = canHaveStart ? (editedStart ?? savedStart) : 0;
  const weight = enteredWeight ?? start;
  const added = Math.max(0, round2(weight - start));
  const setAdded = (n: number) => setWeight(round2(start + n));
  const setStart = (n: number) => {
    setEditedStart(n);
    setWeight(round2(n + added));
  };
  // An old set saved without reps keeps its 0, so saving it can't make reps up;
  // a new set doesn't start from one.
  const [reps, setReps] = useState(() => targetSet?.reps ?? (startFrom?.reps || 10));
  // Completing is the usual case, so it is one tap: Normal is pre-picked.
  // Future days can only plan.
  const [difficulty, setDifficulty] = useState<Difficulty | null>(() =>
    targetSet?.difficulty ?? (isFutureDay ? null : "NORMAL")
  );
  const setup = plateSetup(exerciseLog.exercise.name);
  const canPlan = !isFutureDay && !targetSet?.completed;
  // One more rep (5 seconds) at last time's weight, unless it's already filled in.
  const beat =
    lastTimeSet && !targetSet?.completed && !isFutureDay && (lastTimeSet.reps ?? 0) > 0
      ? { weight: lastTimeSet.weight || start, reps: (lastTimeSet.reps ?? 0) + (timeBased ? 5 : 1) }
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

  // Tapping a number highlights all of it; tapping it again while highlighted closes the pad.
  const toggleField = (field: Field) =>
    setEntry((e) =>
      e?.field === field && e.fresh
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

  // Which button was pressed, so only that one shows the spinner.
  const [pressed, setPressed] = useState<"plan" | "main">("main");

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
    <>
      {/* The save buttons stay put below; everything else scrolls when it doesn't fit. */}
      <div
        className={cn(
          "min-h-0 overflow-y-auto overscroll-contain px-4 pt-2 pb-1",
          entry ? "space-y-4" : "space-y-6",
        )}
      >
        {lastTimeSet && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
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
              fresh={entry?.fresh ?? false}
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
              <RowLabel unit="BAR" caption="or machine, empty" />
              <div className="flex items-center gap-3">
                <ValueButton
                  label="Empty bar or machine weight in pounds"
                  display={display("start")}
                  active={entry?.field === "start"}
                  fresh={entry?.fresh ?? false}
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
            + Add bar or machine weight
          </button>
        ))}

        {/* The number pad takes the drawing's place; the line of text stays. */}
        {setup && <PlateGuide setup={setup} weight={weight} empty={start} drawing={!entry} />}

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
              fresh={entry?.fresh ?? false}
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

        {reps < 1 && (
          <p className="text-sm text-muted-foreground text-center">
            Enter at least 1 {timeBased ? "second" : "rep"} to save this set.
          </p>
        )}

        {error && (
          <p role="alert" className="text-sm text-destructive text-center">
            {error}
          </p>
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

      <div className="flex shrink-0 gap-2 px-4 pt-4 pb-4">
        {canPlan && difficulty && (
          <Button
            variant="secondary"
            className="h-12 flex-1 rounded-full text-base font-bold disabled:opacity-40"
            onClick={() => {
              setPressed("plan");
              handleSave(true);
            }}
            pending={isPending && pressed === "plan"}
            disabled={isPending || reps < 1}
          >
            {isPending && pressed === "plan" ? "Saving…" : "Plan set"}
          </Button>
        )}
        <Button
          className="h-12 flex-1 rounded-full bg-primary text-base text-primary-foreground hover:bg-primary/90 font-bold disabled:opacity-40"
          onClick={() => {
            setPressed("main");
            handleSave(!difficulty);
          }}
          pending={isPending && pressed === "main"}
          disabled={isPending || reps < 1}
        >
          {isPending && pressed === "main"
            ? "Saving…"
            : difficulty
              ? isEditMode && targetSet?.completed
                ? "Save"
                : "Complete set"
              : "Plan set"}
        </Button>
      </div>
    </>
  );
}

export function SetEntrySheet({
  open,
  openId,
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
  /** New each time the sheet opens, so it starts afresh but keeps its content while closing. */
  openId: number;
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
      <SheetContent side="bottom" className="max-h-[92dvh] gap-0">
        <SheetHeader className="pb-4">
          <SheetTitle className="text-foreground">
            Set {isEditMode ? targetSet.setNumber : nextSetNumber} · {exerciseLog?.exercise.name}
          </SheetTitle>
        </SheetHeader>

        {exerciseLog && (
          <SetEntryBody
            key={openId}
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
