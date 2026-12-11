"use client";

import { Loader2 } from "lucide-react";
import { useExercises } from "@/hooks/use-exercises";

/** Stands in for an exercise that was picked but isn't saved yet. */
export function PendingExerciseCard({ exerciseId }: { exerciseId: string }) {
  const { data: exercises } = useExercises();
  const exercise = exercises?.find((e) => e.id === exerciseId);

  return (
    <div
      role="status"
      aria-label={`Adding ${exercise?.name ?? "exercise"}`}
      className="bg-card rounded-xl p-2 opacity-70"
    >
      <div className="flex items-center gap-3 pl-6">
        <div className="m-1 h-10 w-12 animate-pulse rounded-lg bg-white/[0.05]" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold leading-tight">
            {exercise?.name ?? "Adding exercise"}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">Adding…</p>
        </div>
        <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin text-primary" />
      </div>
    </div>
  );
}
