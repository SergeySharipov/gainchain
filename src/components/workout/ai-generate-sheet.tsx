"use client";

import { useState } from "react";
import { Sparkles, Loader2, ChevronRight, Dumbbell } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { apiFetch } from "@/lib/api-client";
import { useWorkout } from "@/context/workout-context";
import { useQueryClient } from "@tanstack/react-query";
import type { ExerciseLogWithDetails } from "@/types";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import { cn } from "@/lib/utils";
import type { MuscleGroup } from "@/types";
import type { GeneratedExercise } from "@/app/api/ai-generate-workout/route";

type Phase = "input" | "loading" | "preview";

export function AiGenerateSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { getOrCreateSessionId } = useWorkout();
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<Phase>("input");
  const [prompt, setPrompt] = useState("");
  const [generated, setGenerated] = useState<GeneratedExercise[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const handleClose = (o: boolean) => {
    if (!o) {
      setPhase("input");
      setGenerated([]);
      setError(null);
    }
    onOpenChange(o);
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setError(null);
    setPhase("loading");

    try {
      const data = await apiFetch<{ exercises: GeneratedExercise[] }>(
        "/api/ai-generate-workout",
        {
          method: "POST",
          body: JSON.stringify({ prompt }),
        }
      );
      setGenerated(data.exercises);
      setPhase("preview");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setPhase("input");
    }
  };

  const handleAddAll = async () => {
    if (generated.length === 0) return;
    setAdding(true);

    try {
      const sessionId = await getOrCreateSessionId();

      for (const genEx of generated) {
        const exerciseLog = await apiFetch<ExerciseLogWithDetails>(
          `/api/workout-sessions/${sessionId}/exercises`,
          {
            method: "POST",
            body: JSON.stringify({ exerciseId: genEx.exerciseId }),
          }
        );

        for (const set of genEx.sets) {
          await apiFetch(
            `/api/workout-sessions/${sessionId}/exercises/${exerciseLog.id}/sets`,
            {
              method: "POST",
              body: JSON.stringify({ weight: set.weight, reps: set.reps }),
            }
          );
        }
      }

      queryClient.invalidateQueries({ queryKey: ["workout-session"] });
      handleClose(false);
    } catch {
      setError("Failed to add exercises. Please try again.");
    } finally {
      setAdding(false);
    }
  };

  const muscleGroupsInPlan = Array.from(
    new Set(generated.map((e) => e.muscleGroup as MuscleGroup))
  );

  return (
    <Sheet open={open} onOpenChange={handleClose}>
      <SheetContent
        side="bottom"
        className="bg-navy-light border-glass-border rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle className="text-foreground flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-cyan" />
            Enter an AI prompt
          </SheetTitle>
        </SheetHeader>

        <div className="px-4 pb-6 space-y-4">
          {phase === "input" && (
            <>
              <p className="text-xs text-muted-foreground">
                Describe your workout goal, available equipment, or target muscles.
              </p>
              <textarea
                className="w-full bg-white/[0.05] border border-glass-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-1 focus:ring-cyan/50 min-h-[100px]"
                placeholder="e.g. Push day chest and triceps, moderate weight, I have dumbbells and a barbell"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                maxLength={500}
              />
              {error && (
                <p className="text-xs text-red-400">{error}</p>
              )}
              <button
                onClick={handleGenerate}
                disabled={!prompt.trim()}
                className="w-full py-3 rounded-xl bg-cyan text-navy font-semibold text-sm disabled:opacity-40 active:scale-[0.98] transition-transform"
              >
                Generate
              </button>
            </>
          )}

          {phase === "loading" && (
            <div className="flex flex-col items-center justify-center py-10 gap-3">
              <Loader2 className="h-8 w-8 text-cyan animate-spin" />
              <p className="text-sm text-muted-foreground">
                Building your workout plan…
              </p>
            </div>
          )}

          {phase === "preview" && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {muscleGroupsInPlan.map((mg) => {
                  const config = MUSCLE_GROUP_CONFIG[mg];
                  return config ? (
                    <span
                      key={mg}
                      className={cn(
                        "px-2 py-0.5 rounded-full text-xs font-semibold",
                        config.bgColor,
                        "text-white"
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
                      className="bg-white/[0.04] border border-glass-border rounded-xl px-4 py-3 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <Dumbbell
                          className={cn("h-4 w-4", config?.color)}
                        />
                        <span className="text-sm font-medium">{ex.name}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {ex.sets.map((set, i) => (
                          <span
                            key={i}
                            className="text-xs bg-white/[0.06] border border-glass-border rounded-lg px-2.5 py-1 text-muted-foreground"
                          >
                            {set.weight > 0 ? `${set.weight} lb × ` : ""}{set.reps} reps
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {error && <p className="text-xs text-red-400">{error}</p>}

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setPhase("input");
                    setGenerated([]);
                    setError(null);
                  }}
                  className="flex-1 py-3 rounded-xl border border-glass-border text-sm text-muted-foreground active:scale-[0.98] transition-transform"
                >
                  Regenerate
                </button>
                <button
                  onClick={handleAddAll}
                  disabled={adding}
                  className="flex-1 py-3 rounded-xl bg-cyan text-navy font-semibold text-sm disabled:opacity-50 active:scale-[0.98] transition-transform flex items-center justify-center gap-1.5"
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
