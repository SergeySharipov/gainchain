"use client";

import { cn } from "@/lib/utils";
import type { ExerciseSet } from "@/types";
import { isTimeBasedExercise } from "@/lib/exercise-utils";

const difficultyColors: Record<string, string> = {
  WARMUP: "border-blue-500/30 text-blue-400",
  EASY: "border-green-500/30 text-green-400",
  NORMAL: "border-cyan/30 text-cyan",
  HARD: "border-red-500/30 text-red-400",
};

export function SetChip({
  set,
  exerciseName,
  onClick,
}: {
  set: ExerciseSet;
  exerciseName?: string;
  onClick?: () => void;
}) {
  const timeBased = isTimeBasedExercise(exerciseName ?? "");
  const isPlanned = !set.completed;
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center px-1.5 py-1.5 rounded-lg border transition-colors hover:bg-white/[0.06]",
        isPlanned
          ? "border-dashed border-glass-border bg-transparent text-muted-foreground opacity-60"
          : cn(
              "bg-white/[0.03]",
              difficultyColors[set.difficulty ?? ""] ?? "border-glass-border",
            ),
      )}
    >
      <span className="font-mono text-xs font-bold">
        {set.weight != null && set.weight > 0 ? set.weight : "-"}{" "}
        <span className="text-[10px] font-normal opacity-60">LB</span>
      </span>
      <span className="font-mono text-xs">
        {set.reps ?? "-"}{" "}
        <span className="text-[10px] font-normal opacity-60">
          {timeBased ? "SEC" : "REP"}
        </span>
      </span>
    </button>
  );
}

export function AddSetChip({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center justify-center w-[55px] h-full min-h-[46px] rounded-lg border border-dashed border-glass-border text-muted-foreground hover:text-cyan hover:border-cyan/30 transition-colors"
    >
      <span className="text-lg">+</span>
    </button>
  );
}
