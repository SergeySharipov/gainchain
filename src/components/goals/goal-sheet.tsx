"use client";

import { useState } from "react";
import {
  ChoiceButtons,
  ExerciseChooser,
  GoalField,
  goalInputClass,
  MeasurementChooser,
} from "@/components/goals/goal-form-fields";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  useCreateGoal,
  useUpdateGoal,
  type Goal,
  type GoalMetric,
  type GoalType,
} from "@/hooks/use-goals";
import { useExercises } from "@/hooks/use-exercises";
import { useMeasurementCategories } from "@/hooks/use-measurements";
import { localDateString } from "@/lib/date";
import { cn } from "@/lib/utils";

const GOAL_TYPES: { value: GoalType; label: string }[] = [
  { value: "EXERCISE", label: "Exercise" },
  { value: "MEASUREMENT", label: "Measurement" },
];

const exerciseMetrics = (timed: boolean): { value: GoalMetric; label: string }[] => [
  { value: "REPS", label: timed ? "Time" : "Reps" },
  { value: "WEIGHT", label: "Weight" },
];

function GoalForm({ editGoal, onClose }: { editGoal: Goal | null; onClose: () => void }) {
  const [goalType, setGoalType] = useState<GoalType>(editGoal?.type ?? "EXERCISE");
  const [exerciseId, setExerciseId] = useState(editGoal?.exerciseId ?? "");
  const [measurementKey, setMeasurementKey] = useState(editGoal?.measurementKey ?? "");
  const [metric, setMetric] = useState<GoalMetric>(editGoal?.metric ?? "REPS");
  const [targetValue, setTargetValue] = useState(editGoal ? String(editGoal.targetValue) : "");
  const savedDeadline = editGoal?.deadline?.slice(0, 10) ?? "";
  const [deadline, setDeadline] = useState(savedDeadline);

  const { data: categories = [] } = useMeasurementCategories();
  const { data: exercises = [] } = useExercises();
  const createGoal = useCreateGoal();
  const updateGoal = useUpdateGoal();
  const isPending = createGoal.isPending || updateGoal.isPending;

  const isExercise = goalType === "EXERCISE";
  const target = parseFloat(targetValue);
  // An overdue goal keeps its deadline while the rest of it is edited.
  const today = localDateString();
  const deadlinePassed = !!deadline && deadline < today && deadline !== savedDeadline;
  const canSubmit = target > 0 && !deadlinePassed && !!(isExercise ? exerciseId : measurementKey);

  const measurementUnit = categories.find((c) => c.key === measurementKey)?.unit ?? "";
  const timed = exercises.find((e) => e.id === exerciseId)?.isTimeBased ?? false;
  const exerciseUnit = metric === "WEIGHT" ? "lb" : timed ? "seconds" : "reps";
  const targetUnit = isExercise ? exerciseUnit : measurementKey && measurementUnit;

  async function handleSubmit() {
    if (!canSubmit) return;

    const goal = {
      exerciseId: isExercise ? exerciseId : undefined,
      measurementKey: isExercise ? undefined : measurementKey,
      metric: isExercise ? metric : ("VALUE" as const),
      targetValue: target,
    };
    try {
      if (editGoal) {
        await updateGoal.mutateAsync({ ...goal, id: editGoal.id, deadline: deadline || null });
      } else {
        await createGoal.mutateAsync({
          ...goal,
          type: goalType,
          deadline: deadline || undefined,
        });
      }
    } catch {
      return; // Keep the form open; the mutation cache shows the error toast.
    }

    onClose();
  }

  return (
    <div className="flex flex-col overflow-hidden flex-1">
      <div className="overflow-y-auto flex-1 px-4 space-y-5 py-2">
        <GoalField label="Type">
          <ChoiceButtons options={GOAL_TYPES} value={goalType} onChange={setGoalType} />
        </GoalField>

        {isExercise ? (
          <>
            <GoalField label="Exercise">
              <ExerciseChooser value={exerciseId} onChange={setExerciseId} />
            </GoalField>
            <GoalField label="Metric">
              <ChoiceButtons options={exerciseMetrics(timed)} value={metric} onChange={setMetric} />
            </GoalField>
          </>
        ) : (
          <GoalField label="Measurement">
            <MeasurementChooser
              categories={categories}
              value={measurementKey}
              onChange={setMeasurementKey}
            />
          </GoalField>
        )}

        <GoalField label={targetUnit ? `Target (${targetUnit})` : "Target"}>
          <input
            type="number"
            inputMode="decimal"
            onFocus={(e) => e.target.select()}
            value={targetValue}
            onChange={(e) => setTargetValue(e.target.value)}
            placeholder="e.g. 14"
            className={cn(goalInputClass, "placeholder:text-muted-foreground")}
          />
        </GoalField>

        <GoalField label="Deadline (optional)">
          <input
            type="date"
            min={today}
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className={cn(goalInputClass, "text-foreground [color-scheme:dark]")}
          />
          {deadlinePassed && (
            <p role="alert" className="mt-1.5 text-xs text-destructive">
              Pick today or a later day.
            </p>
          )}
        </GoalField>
      </div>

      <div className="px-4 pb-4 pt-2">
        <Button
          type="button"
          onClick={handleSubmit}
          pending={isPending}
          disabled={!canSubmit}
          className="h-11 w-full rounded-xl"
        >
          {isPending ? "Saving…" : editGoal ? "Update Goal" : "Save Goal"}
        </Button>
      </div>
    </div>
  );
}

/** Adds a goal, or changes `editGoal` when there is one. */
export function GoalSheet({
  open,
  onOpenChange,
  editGoal,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editGoal: Goal | null;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="pb-safe max-h-[90vh] flex flex-col overflow-hidden"
      >
        <SheetHeader>
          <SheetTitle>{editGoal ? "Edit Goal" : "New Goal"}</SheetTitle>
        </SheetHeader>
        <GoalForm
          key={editGoal?.id ?? "new"}
          editGoal={editGoal}
          onClose={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  );
}
