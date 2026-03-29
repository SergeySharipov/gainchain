"use client";

import { useState, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Minus, Plus, Trash2 } from "lucide-react";
import type { Difficulty, ExerciseLogWithDetails, ExerciseSet } from "@/types";

const DIFFICULTIES: { value: Difficulty; label: string; color: string }[] = [
  { value: "WARMUP", label: "WARMUP", color: "bg-blue-500" },
  { value: "EASY", label: "EASY", color: "bg-green-500" },
  { value: "NORMAL", label: "NORMAL", color: "bg-cyan" },
  { value: "HARD", label: "HARD", color: "bg-red-500" },
];

export function SetEntrySheet({
  open,
  onOpenChange,
  exerciseLog,
  targetSet,
  onSave,
  onDelete,
  isPending,
  isDeleting,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exerciseLog: ExerciseLogWithDetails | null;
  targetSet: ExerciseSet | null; // null = create mode, set = edit mode
  onSave: (data: {
    setId?: string;
    weight: number;
    reps: number;
    difficulty: Difficulty;
  }) => void;
  onDelete?: (setId: string) => void;
  isPending: boolean;
  isDeleting?: boolean;
}) {
  const [weight, setWeight] = useState(0);
  const [reps, setReps] = useState(10);
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);

  const isEditMode = targetSet != null;

  useEffect(() => {
    if (open && exerciseLog) {
      if (isEditMode && targetSet) {
        // Pre-fill from the set being edited
        setWeight(targetSet.weight ?? 0);
        setReps(targetSet.reps ?? 10);
        setDifficulty(targetSet.difficulty ?? null);
      } else {
        // Pre-fill from last completed set
        const completedSets = exerciseLog.sets.filter((s) => s.completed);
        const lastCompleted = completedSets[completedSets.length - 1];
        setWeight(lastCompleted?.weight ?? 0);
        setReps(lastCompleted?.reps ?? 10);
        setDifficulty(null);
      }
    }
  }, [open, exerciseLog, isEditMode, targetSet]);

  const handleSave = () => {
    if (!difficulty) return;
    onSave({
      setId: targetSet?.id,
      weight,
      reps,
      difficulty,
    });
  };

  const nextSetNumber = exerciseLog
    ? exerciseLog.sets.filter((s) => s.completed).length + 1
    : 1;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="bg-navy-light border-glass-border rounded-t-2xl"
      >
        <SheetHeader className="pb-4">
          <SheetTitle className="text-foreground flex items-center justify-between">
            <span className="flex items-center gap-2">
              {exerciseLog?.exercise.thumbnailUrl ? (
                <img src={exerciseLog.exercise.thumbnailUrl} alt={exerciseLog.exercise.name} className="w-6 h-6 rounded object-cover" />
              ) : (
                <span className="text-lg">🏋️</span>
              )}
              Set #{isEditMode ? targetSet.setNumber : nextSetNumber} —{" "}
              {exerciseLog?.exercise.name}
            </span>
            {isEditMode && onDelete && (
              <button
                onClick={() => onDelete(targetSet.id)}
                disabled={isDeleting}
                className="p-1.5 rounded-lg text-red-400 hover:bg-red-400/10 transition-colors disabled:opacity-40"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-6 px-4 pb-6">
          {/* Weight Control */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground w-12">LB</span>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="icon"
                className="h-10 w-10 rounded-full border-glass-border"
                onClick={() => setWeight(Math.max(0, weight - 5))}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <input
                type="number"
                value={weight}
                onChange={(e) => setWeight(Number(e.target.value))}
                className="w-20 text-center font-mono text-2xl font-bold bg-transparent border-b border-cyan/30 focus:border-cyan outline-none"
              />
              <Button
                variant="outline"
                size="icon"
                className="h-10 w-10 rounded-full border-glass-border"
                onClick={() => setWeight(weight + 1)}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Reps Control */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground w-12">REP</span>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="icon"
                className="h-10 w-10 rounded-full border-glass-border"
                onClick={() => setReps(Math.max(1, reps - 1))}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <input
                type="number"
                value={reps}
                onChange={(e) => setReps(Number(e.target.value))}
                className="w-20 text-center font-mono text-2xl font-bold bg-transparent border-b border-cyan/30 focus:border-cyan outline-none"
              />
              <Button
                variant="outline"
                size="icon"
                className="h-10 w-10 rounded-full border-glass-border"
                onClick={() => setReps(reps + 1)}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Difficulty Selector */}
          <div className="flex gap-2 justify-center">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.value}
                onClick={() => setDifficulty(d.value)}
                className={cn(
                  "px-3 py-1.5 rounded-full text-[11px] font-bold tracking-wide transition-all",
                  difficulty === d.value
                    ? `${d.color} text-white`
                    : "bg-white/[0.05] text-muted-foreground hover:text-foreground"
                )}
              >
                {d.label}
              </button>
            ))}
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <Button
              variant="ghost"
              className="flex-1 text-muted-foreground"
              onClick={() => onOpenChange(false)}
            >
              CANCEL
            </Button>
            <Button
              className="flex-1 bg-cyan text-navy hover:bg-cyan/90 font-bold disabled:opacity-40"
              onClick={handleSave}
              disabled={isPending || !difficulty}
            >
              {isPending ? "SAVING..." : isEditMode ? "SAVE" : "COMPLETE SET"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
