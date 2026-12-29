"use client";

import { useState } from "react";
import { Check, MessageCircleQuestion, Plus } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { VALIDATION } from "@/constants";
import { useWorkout } from "@/context/workout-context";
import { useAddPlan } from "@/hooks/use-workout-session";
import { apiFetch, ApiError } from "@/lib/api-client";
import { planSetLabel, type GeneratedExercise } from "@/lib/generated-workout";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import type { MuscleGroup } from "@/types";

type Advice = { question: string; answer: string; exercises: GeneratedExercise[] };

/** Cardio has no parts to cover. */
const hasParts = (group: MuscleGroup) => group !== "CARDIO";

/** Ready-made questions, the first about the muscle group with the most exercises. */
function quickQuestions(groups: MuscleGroup[]): string[] {
  const counts = new Map<MuscleGroup, number>();
  for (const group of groups.filter(hasParts)) counts.set(group, (counts.get(group) ?? 0) + 1);
  const [main] = [...counts].sort((a, b) => b[1] - a[1]);
  return [
    ...(main
      ? [`Does this workout cover all parts of my ${MUSCLE_GROUP_CONFIG[main[0]].label.toLowerCase()}?`]
      : []),
    "Should I add an exercise?",
    "Is this enough, or too much?",
  ];
}

function errorMessage(e: unknown): string {
  if (e instanceof ApiError && (e.data?.error === "quota_exceeded" || e.data?.error === "all_models_unavailable")) {
    return "The AI is busy right now. Try again in a minute.";
  }
  return e instanceof Error && e.message ? e.message : "Something went wrong";
}

/**
 * Answers a question about the day's workout, and offers any exercise the
 * coach suggests. The answer stays after closing, to come back to between sets.
 */
export function AiAdviceSheet({
  open,
  onOpenChange,
  date,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: string;
}) {
  const { session, getOrCreateSessionId } = useWorkout();
  const addPlan = useAddPlan();
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [error, setError] = useState<string | null>(null);

  const logs = session?.exerciseLogs ?? [];
  const inWorkout = new Set(logs.map((log) => log.exerciseId));

  async function ask(text: string) {
    const asked = text.trim();
    if (!asked || asking) return;
    setQuestion(asked);
    setAsking(true);
    setError(null);
    try {
      const reply = await apiFetch<Omit<Advice, "question">>("/api/ai-workout-advice", {
        method: "POST",
        body: JSON.stringify({ date, question: asked }),
      });
      setAdvice({ question: asked, ...reply });
      setQuestion("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setAsking(false);
    }
  }

  async function add(exercise: GeneratedExercise) {
    setError(null);
    try {
      const sessionId = await getOrCreateSessionId();
      await addPlan.mutateAsync({ sessionId, exercises: [exercise] });
    } catch {
      setError("Failed to add the exercise. Please try again.");
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="pb-safe max-h-[85vh] flex flex-col overflow-hidden">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <MessageCircleQuestion className="h-4 w-4 text-primary" />
            Ask about this workout
          </SheetTitle>
        </SheetHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-6">
          {asking ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center" role="status">
              <Spinner className="size-8 text-primary" />
              <p className="text-sm text-muted-foreground">{question}</p>
            </div>
          ) : (
            <>
              {advice && (
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground">{advice.question}</p>
                  <div className="text-sm leading-relaxed space-y-3 [&_strong]:text-primary [&_strong]:font-semibold [&_ul]:space-y-1 [&_li]:ml-4 [&_li]:list-disc">
                    <ReactMarkdown>{advice.answer}</ReactMarkdown>
                  </div>
                  {advice.exercises.map((exercise) => {
                    const added = inWorkout.has(exercise.exerciseId);
                    return (
                      <div
                        key={exercise.exerciseId}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-white/[0.04] px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{exercise.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {exercise.sets.map((set) => planSetLabel(set, exercise.isTimeBased)).join(", ")}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant={added ? "ghost" : "default"}
                          className="h-9 shrink-0 rounded-full px-3"
                          aria-label={`${added ? "Added" : "Add"} ${exercise.name}`}
                          disabled={added || addPlan.isPending}
                          onClick={() => add(exercise)}
                        >
                          {added ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                          {added ? "Added" : "Add"}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}

              {error && (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                {quickQuestions(logs.map((log) => log.exercise.muscleGroup)).map((text) => (
                  <button
                    key={text}
                    type="button"
                    onClick={() => ask(text)}
                    className="min-h-9 rounded-full border border-border bg-secondary px-3.5 py-1.5 text-left text-sm active:bg-white/15"
                  >
                    {text}
                  </button>
                ))}
              </div>
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  ask(question);
                }}
              >
                {/* 16px text, or iOS zooms in on focus. */}
                <textarea
                  aria-label="Your question"
                  className="min-h-20 w-full resize-none rounded-xl border border-border bg-white/[0.05] px-4 py-3 text-base placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                  placeholder={advice ? "Ask something else" : "Or ask in your own words"}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  maxLength={VALIDATION.WORKOUT_QUESTION_MAX_LENGTH}
                />
                <Button type="submit" disabled={!question.trim()} className="h-11 w-full rounded-full text-base">
                  Ask
                </Button>
              </form>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
