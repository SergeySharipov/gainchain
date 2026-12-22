"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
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
        <Skeleton className="m-1 h-10 w-12 rounded-lg" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold leading-tight">
            {exercise?.name ?? "Adding exercise"}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">Adding…</p>
        </div>
        <Spinner aria-hidden className="mr-2 shrink-0 text-primary" />
      </div>
    </div>
  );
}
