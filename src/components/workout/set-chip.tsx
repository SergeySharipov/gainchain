"use client";

import { cn } from "@/lib/utils";
import type { ExerciseSet } from "@/types";

const difficultyMark: Record<string, { label: string }> = {
  WARMUP: { label: "warmup" },
  HARD: { label: "hard" },
};

const difficultyColors: Record<string, string> = {
  WARMUP: "border-muted-foreground/50 text-muted-foreground",
  NORMAL: "border-primary/60 text-primary",
  HARD: "border-destructive/70 text-destructive",
};

function Diff({ current, previous }: { current: number | null | undefined; previous: number | null | undefined }) {
  if (current == null || previous == null || previous === 0) return null;
  const diff = current - previous;
  if (diff === 0) return null;
  return (
    <span className={cn("text-[10px] font-normal ml-0.5", diff > 0 ? "text-success" : "text-destructive")}>
      {diff > 0 ? `+${diff}` : diff}
    </span>
  );
}

export function SetChip({
  set,
  previousSet,
  isTimeBased,
  onClick,
}: {
  set: ExerciseSet;
  previousSet?: ExerciseSet;
  isTimeBased?: boolean;
  onClick?: () => void;
}) {
  const isPlanned = !set.completed;
  const mark = !isPlanned ? difficultyMark[set.difficulty ?? ""] : undefined;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${isPlanned ? "Planned" : "Completed"} set: ${set.weight ?? 0} lb, ${set.reps ?? 0} ${isTimeBased ? "seconds" : "reps"}${mark ? `, ${mark.label}` : ""}`}
      className={cn(
        "relative flex flex-col items-start px-1.5 py-1.5 rounded-lg border transition-colors hover:bg-white/[0.06]",
        isPlanned
          ? "border-dashed border-border bg-transparent opacity-60"
          : cn(
              "bg-white/[0.03]",
              difficultyColors[set.difficulty ?? ""]?.split(" ")[0] ?? "border-border",
            ),
      )}
    >
      <span className="tabular-nums text-xs font-bold text-white">
        {set.weight != null && set.weight > 0 ? set.weight : "-"}
        <span className="text-[11px] font-normal text-muted-foreground"> LB</span>
        <Diff current={set.weight} previous={previousSet?.weight} />
      </span>
      <span className="tabular-nums text-xs text-white">
        {set.reps ?? "-"}
        <span className="text-[11px] font-normal text-muted-foreground"> {isTimeBased ? "SEC" : "REP"}</span>
        <Diff current={set.reps} previous={previousSet?.reps} />
      </span>
    </button>
  );
}

export function AddSetChip({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Add set"
      className="flex items-center justify-center w-[55px] h-full min-h-[46px] rounded-lg border border-dashed border-border text-muted-foreground hover:text-primary hover:border-primary/30 transition-colors"
    >
      <span className="text-lg">+</span>
    </button>
  );
}
