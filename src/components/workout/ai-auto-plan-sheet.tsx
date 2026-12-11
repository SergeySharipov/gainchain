"use client";

import { useEffect, useState } from "react";
import { Sparkles, Loader2, ChevronRight, Dumbbell, History } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { apiFetch } from "@/lib/api-client";
import { useWorkout } from "@/context/workout-context";
import { useAddPlan } from "@/hooks/use-workout-session";
import { useNextWorkout } from "@/hooks/use-next-workout";
import { formatDateOnly } from "@/lib/date";
import { planFromWorkout } from "@/lib/next-workout";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import { cn } from "@/lib/utils";
import type { MuscleGroup } from "@/types";
import type { GeneratedExercise } from "@/lib/generated-workout";

type Phase = "loading" | "preview" | "error";

/**
 * Plans today's workout. With history, it offers at once the past workout whose
 * muscles are most overdue, with the sets done last time; the AI plan is one
 * tap away. Without history, it asks the AI straight away.
 */
export function AiAutoPlanSheet({
  open,
  onOpenChange,
  today,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  today: string;
}) {
  const nextQuery = useNextWorkout(today);
  const { getOrCreateSessionId } = useWorkout();
  const addPlan = useAddPlan();
  const [phase, setPhase] = useState<Phase>("loading");
  const [generated, setGenerated] = useState<GeneratedExercise[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [source, setSource] = useState<"history" | "ai">("ai");

  const generate = async () => {
    setSource("ai");
    setPhase("loading");
    setError(null);
    try {
      const data = await apiFetch<{ exercises: GeneratedExercise[] }>(
        "/api/ai-auto-plan",
        { method: "POST" },
      );
      setGenerated(data.exercises);
      setPhase("preview");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setPhase("error");
    }
  };

  // On open, wait for the history: a plan from it needs no AI call.
  const nextReady = !nextQuery.isPending;
  useEffect(() => {
    if (!open || !nextReady) return;
    const plan = nextQuery.data ? planFromWorkout(nextQuery.data) : [];
    if (plan.length > 0) {
      setSource("history");
      setGenerated(plan);
      setError(null);
      setPhase("preview");
    } else {
      generate();
    }
    // Only on opening (or once the history arrives), not on every refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, nextReady]);

  const handleClose = (o: boolean) => {
    if (!o) {
      setPhase("loading");
      setGenerated([]);
      setError(null);
    }
    onOpenChange(o);
  };

  const handleAddAll = async () => {
    if (generated.length === 0) return;
    setAdding(true);
    setError(null);
    try {
      const sessionId = await getOrCreateSessionId();
      // One request, saved all or nothing: a retry after a failure can't add
      // the exercises that made it the first time a second time.
      await addPlan.mutateAsync({ sessionId, exercises: generated });
      handleClose(false);
    } catch {
      setError("Failed to add exercises. Please try again.");
    } finally {
      setAdding(false);
    }
  };

  const muscleGroupsInPlan = Array.from(
    new Set(generated.map((e) => e.muscleGroup as MuscleGroup)),
  );

  return (
    <Sheet open={open} onOpenChange={handleClose}>
      <SheetContent
        side="bottom"
      >
        <SheetHeader>
          <SheetTitle className="text-foreground flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Plan today&apos;s workout
          </SheetTitle>
        </SheetHeader>

        <div className="px-4 pb-6 space-y-4">
          {phase === "loading" && (
            <div className="flex flex-col items-center justify-center py-10 gap-3">
              <Loader2 className="h-8 w-8 text-primary animate-spin" />
              <p className="text-sm text-muted-foreground">
                Analyzing your history and building a plan…
              </p>
            </div>
          )}

          {phase === "error" && (
            <>
              <p className="text-xs text-destructive">{error}</p>
              <button
                onClick={generate}
                className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm active:scale-[0.98] transition-transform"
              >
                Try again
              </button>
            </>
          )}

          {phase === "preview" && (
            <>
              {source === "history" && nextQuery.data && (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <History className="h-3.5 w-3.5 shrink-0" />
                  Your most overdue workout, last done{" "}
                  {formatDateOnly(nextQuery.data.date, { weekday: "short", month: "short", day: "numeric" })}
                </p>
              )}
              <div className="flex flex-wrap gap-1.5">
                {muscleGroupsInPlan.map((mg) => {
                  const config = MUSCLE_GROUP_CONFIG[mg];
                  return config ? (
                    <span
                      key={mg}
                      className={cn(
                        "px-2 py-0.5 rounded-full text-xs font-semibold text-white",
                        config.bgColor,
                      )}
                    >
                      {config.label}
                    </span>
                  ) : null;
                })}
              </div>

              <div className="overflow-y-auto max-h-[45vh] space-y-3">
                {generated.map((ex) => {
                  const config =
                    MUSCLE_GROUP_CONFIG[ex.muscleGroup as MuscleGroup];
                  return (
                    <div
                      key={ex.exerciseId}
                      className="bg-white/[0.04] border border-border rounded-xl px-4 py-3 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <Dumbbell className={cn("h-4 w-4", config?.color)} />
                        <span className="text-sm font-medium">{ex.name}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {ex.sets.map((set, i) => (
                          <span
                            key={i}
                            className="text-xs bg-white/[0.06] border border-border rounded-lg px-2.5 py-1 text-muted-foreground"
                          >
                            {set.weight > 0 ? `${set.weight} lb × ` : ""}
                            {set.reps} reps
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {error && <p className="text-xs text-destructive">{error}</p>}

              <div className="flex gap-3">
                <button
                  onClick={generate}
                  className="flex-1 py-3 rounded-xl border border-border text-sm text-muted-foreground active:scale-[0.98] transition-transform"
                >
                  {source === "history" ? "Ask AI instead" : "Regenerate"}
                </button>
                <button
                  onClick={handleAddAll}
                  disabled={adding}
                  className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm disabled:opacity-50 active:scale-[0.98] transition-transform flex items-center justify-center gap-1.5"
                >
                  {adding ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      Add all
                      <ChevronRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
