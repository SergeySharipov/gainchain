"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlateGuide } from "@/components/workout/plate-guide";
import { SetChip } from "@/components/workout/set-chip";
import { cn } from "@/lib/utils";
import type { Difficulty, ExerciseSet } from "@/types";

const LAST_TIME = { weight: 170, reps: 9 };
const MIN_WEIGHT = 45;
const MAX_WEIGHT = 315;

const DIFFICULTIES: { value: Difficulty; label: string; color: string }[] = [
  { value: "WARMUP", label: "Warmup", color: "bg-muted-foreground" },
  { value: "NORMAL", label: "Normal", color: "bg-primary" },
  { value: "HARD", label: "Hard", color: "bg-destructive" },
];

function chipSet(weight: number, reps: number, difficulty: Difficulty): ExerciseSet {
  return {
    id: "demo",
    exerciseLogId: "demo",
    setNumber: 2,
    weight,
    reps,
    difficulty,
    completed: true,
    timestamp: new Date(0),
  };
}

function resultLine(weight: number, reps: number): string {
  if (weight < LAST_TIME.weight || reps < LAST_TIME.reps) return "Set logged.";
  const gains = [
    weight > LAST_TIME.weight && `${weight - LAST_TIME.weight} lb`,
    reps > LAST_TIME.reps &&
      `${reps - LAST_TIME.reps} ${reps - LAST_TIME.reps === 1 ? "rep" : "reps"}`,
  ].filter(Boolean);
  return gains.length > 0 ? `You beat last time by ${gains.join(" and ")}.` : "You matched last time.";
}

function Stepper({
  name,
  unit,
  caption,
  value,
  onStep,
  min,
  max,
}: {
  name: string;
  unit: string;
  caption?: string;
  value: number;
  onStep: (value: number) => void;
  min: number;
  max: number;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="flex flex-col text-sm text-muted-foreground">
        {unit}
        {caption && <span className="text-xs leading-tight">{caption}</span>}
      </span>
      <div className="flex items-center gap-3">
        <output aria-label={name} className="w-20 text-center text-2xl font-bold tabular-nums">
          {value}
        </output>
        <Button
          variant="outline"
          size="icon"
          className="h-11 w-11 rounded-full"
          aria-label={`Decrease ${name}`}
          disabled={value <= min}
          onClick={() => onStep(value - 1)}
        >
          <Minus />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-11 w-11 rounded-full"
          aria-label={`Increase ${name}`}
          disabled={value >= max}
          onClick={() => onStep(value + 1)}
        >
          <Plus />
        </Button>
      </div>
    </div>
  );
}

/**
 * The app's set panel to try on the landing page. It steps, fills in "Beat it"
 * and shows the logged set the way SetEntrySheet does, so keep it in step with
 * that. The one extra is the bar doing a rep when the reps go up.
 */
export function PlayableSet() {
  const [weight, setWeight] = useState(LAST_TIME.weight);
  const [reps, setReps] = useState(LAST_TIME.reps);
  const [difficulty, setDifficulty] = useState<Difficulty>("NORMAL");
  const [logged, setLogged] = useState(false);
  const [rep, setRep] = useState(0);

  const beaten = weight === LAST_TIME.weight && reps === LAST_TIME.reps + 1;

  const beatIt = () => {
    setWeight(LAST_TIME.weight);
    setReps(LAST_TIME.reps + 1);
    setRep((n) => n + 1);
  };

  const stepReps = (n: number) => {
    if (n > reps) setRep((r) => r + 1);
    setReps(n);
  };

  const startOver = () => {
    setWeight(LAST_TIME.weight);
    setReps(LAST_TIME.reps);
    setDifficulty("NORMAL");
    setLogged(false);
  };

  return (
    <section aria-label="Try logging a set" className="w-full max-w-md">
      <div className="flex min-h-[33.75rem] flex-col rounded-3xl bg-popover p-6">
        <p className="text-lg font-semibold">
          {logged ? "Barbell Bench Press" : "Set 2 · Barbell Bench Press"}
        </p>
        {logged ? (
          <div className="flex flex-1 flex-col">
            <div className="mt-6 w-fit origin-left scale-150">
              <SetChip
                set={chipSet(weight, reps, difficulty)}
                previousSet={chipSet(LAST_TIME.weight, LAST_TIME.reps, "NORMAL")}
                onClick={() => setLogged(false)}
              />
            </div>
            <p role="status" className="mt-8 text-2xl leading-snug font-semibold text-balance">
              {resultLine(weight, reps)}
            </p>
            <p className="mt-2 text-foreground/80">
              Next time, this set is the one to beat.
            </p>
            <Button
              // Takes the focus from "Complete set", which just went away.
              autoFocus
              variant="secondary"
              className="mt-auto h-12 w-full rounded-full text-base"
              onClick={startOver}
            >
              Try again
            </Button>
          </div>
        ) : (
          <div className="mt-4 flex flex-1 flex-col gap-6">
            <div className="flex min-h-9 items-center justify-between gap-3 text-xs text-muted-foreground sm:text-sm">
              <p>
                Last time:{" "}
                <span className="text-foreground tabular-nums">
                  {LAST_TIME.weight} lb × {LAST_TIME.reps}
                </span>
              </p>
              {!beaten && (
                <button
                  type="button"
                  onClick={beatIt}
                  className="min-h-9 rounded-full border border-primary/40 px-3 font-medium whitespace-nowrap text-primary outline-none hover:bg-primary/10 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  Beat it:{" "}
                  <span className="tabular-nums">
                    {LAST_TIME.weight} lb × {LAST_TIME.reps + 1}
                  </span>
                </button>
              )}
            </div>
            <Stepper
              name="weight"
              unit="LB"
              caption="total"
              value={weight}
              onStep={setWeight}
              min={MIN_WEIGHT}
              max={MAX_WEIGHT}
            />
            <PlateGuide weight={weight} demoReps={rep} className="pt-2 text-[11px]" />
            <Stepper name="reps" unit="REP" value={reps} onStep={stepReps} min={1} max={30} />
            <div role="group" aria-label="How hard it was" className="flex justify-center gap-2">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  aria-pressed={difficulty === d.value}
                  onClick={() => setDifficulty(d.value)}
                  className={cn(
                    "h-9 rounded-full px-4 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    difficulty === d.value
                      ? `${d.color} text-primary-foreground`
                      : "bg-secondary text-muted-foreground hover:text-foreground",
                  )}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <Button
              className="mt-auto h-12 w-full rounded-full text-base font-bold"
              onClick={() => setLogged(true)}
            >
              Complete set
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
