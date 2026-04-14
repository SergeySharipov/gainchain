"use client";

import { useState, useMemo, useEffect } from "react";
import { Plus, Trash2, Target, Trophy, Clock, Pencil } from "lucide-react";
import { useGoals, useCreateGoal, useUpdateGoal, useDeleteGoal } from "@/hooks/use-goals";
import type { Goal, GoalMetric, GoalType } from "@/hooks/use-goals";
import { useExercises } from "@/hooks/use-exercises";
import { useMeasurementCategories } from "@/hooks/use-measurements";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

// ── helpers ──────────────────────────────────────────────────

function daysUntil(dateStr: string): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function formatDeadline(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function goalProgress(goal: Goal): {
  pct: number;
  achieved: boolean;
  status: "achieved" | "overdue" | "warning" | "active" | "none";
} {
  if (goal.currentValue == null) {
    const days = goal.deadline ? daysUntil(goal.deadline) : null;
    const status =
      days !== null && days < 0
        ? "overdue"
        : days !== null && days <= 7
          ? "warning"
          : "active";
    return { pct: 0, achieved: false, status };
  }
  const pct = Math.min(100, (goal.currentValue / goal.targetValue) * 100);
  const achieved = goal.currentValue >= goal.targetValue;
  if (achieved) return { pct: 100, achieved: true, status: "achieved" };
  const days = goal.deadline ? daysUntil(goal.deadline) : null;
  const status =
    days !== null && days < 0
      ? "overdue"
      : days !== null && days <= 7
        ? "warning"
        : "active";
  return { pct, achieved: false, status };
}

const statusColors = {
  achieved: "bg-green-500",
  overdue: "bg-red-500",
  warning: "bg-amber-400",
  active: "bg-cyan",
  none: "bg-cyan",
};

const statusTextColors = {
  achieved: "text-green-400",
  overdue: "text-red-400",
  warning: "text-amber-400",
  active: "text-cyan",
  none: "text-muted-foreground",
};

// ── sub-components ───────────────────────────────────────────

function GoalRow({
  goal,
  onEdit,
  onDelete,
}: {
  goal: Goal;
  onEdit: (goal: Goal) => void;
  onDelete: (id: string) => void;
}) {
  const { pct, achieved, status } = goalProgress(goal);
  const days = goal.deadline ? daysUntil(goal.deadline) : null;

  const deadlineLabel = (() => {
    if (!goal.deadline) return null;
    if (achieved) return "Goal reached!";
    if (days === null) return null;
    if (days < 0) return `${Math.abs(days)}d overdue`;
    if (days === 0) return "Due today";
    return `${days}d left`;
  })();

  const metricLabel =
    goal.metric === "REPS" ? "reps" : goal.metric === "WEIGHT" ? goal.unit ?? "lb" : goal.unit ?? "";

  return (
    <div className="space-y-2 py-3 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium">
              {goal.metric === "REPS" ? `${goal.targetValue} reps` : `${goal.targetValue} ${metricLabel}`}
            </span>
            {goal.deadline && (
              <span className="text-xs text-muted-foreground">
                by {formatDeadline(goal.deadline)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            {goal.currentValue != null ? (
              <span className="text-muted-foreground">
                Current:{" "}
                <span className={cn("font-mono font-medium", statusTextColors[status])}>
                  {goal.currentValue}
                </span>
                <span className="text-muted-foreground"> / {goal.targetValue} {metricLabel}</span>
              </span>
            ) : (
              <span className="text-muted-foreground italic text-xs">No results since goal set</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {deadlineLabel && (
            <span className={cn("text-xs font-medium", statusTextColors[status])}>
              {deadlineLabel}
            </span>
          )}
          <button
            type="button"
            onClick={() => onEdit(goal)}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-white/[0.06]"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(goal.id)}
            className="p-1.5 rounded-md text-muted-foreground hover:text-red-400 hover:bg-red-400/10"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full bg-white/[0.06] rounded-full overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", statusColors[status])}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function ExerciseGoalGroup({
  exerciseName,
  muscleGroup,
  goals,
  onEdit,
  onDelete,
}: {
  exerciseName: string;
  muscleGroup: string | null;
  goals: Goal[];
  onEdit: (goal: Goal) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="glass rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <Target className="h-4 w-4 text-cyan shrink-0" />
        <div>
          <p className="text-sm font-semibold">{exerciseName}</p>
          {muscleGroup && (
            <p className="text-xs text-muted-foreground capitalize">
              {muscleGroup.toLowerCase()}
            </p>
          )}
        </div>
      </div>
      <div className="divide-y divide-white/[0.05]">
        {goals.map((goal) => (
          <GoalRow key={goal.id} goal={goal} onEdit={onEdit} onDelete={onDelete} />
        ))}
      </div>
    </div>
  );
}

function MeasurementGoalCard({
  goal,
  onEdit,
  onDelete,
}: {
  goal: Goal;
  onEdit: (goal: Goal) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="glass rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <Target className="h-4 w-4 text-violet-400 shrink-0" />
        <div>
          <p className="text-sm font-semibold">{goal.measurementLabel ?? goal.measurementKey}</p>
          <p className="text-xs text-muted-foreground">Measurement goal</p>
        </div>
      </div>
      <div>
        <GoalRow goal={goal} onEdit={onEdit} onDelete={onDelete} />
      </div>
    </div>
  );
}

// ── Add Goal Sheet ────────────────────────────────────────────

function AddGoalSheet({
  open,
  onOpenChange,
  editGoal,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editGoal?: Goal | null;
}) {
  const isEditing = !!editGoal;
  const [goalType, setGoalType] = useState<GoalType>(editGoal?.type ?? "EXERCISE");
  const [exerciseSearch, setExerciseSearch] = useState("");
  const [selectedExerciseId, setSelectedExerciseId] = useState(editGoal?.exerciseId ?? "");
  const [metric, setMetric] = useState<GoalMetric>(editGoal?.metric ?? "REPS");
  const [targetValue, setTargetValue] = useState(editGoal ? String(editGoal.targetValue) : "");
  const [deadline, setDeadline] = useState(editGoal?.deadline ? editGoal.deadline.slice(0, 10) : "");
  const [selectedMeasurementKey, setSelectedMeasurementKey] = useState(editGoal?.measurementKey ?? "");

  const { data: exercises = [] } = useExercises();
  const { data: categories = [] } = useMeasurementCategories();
  const createGoal = useCreateGoal();
  const updateGoal = useUpdateGoal();

  useEffect(() => {
    if (editGoal) {
      setGoalType(editGoal.type);
      setSelectedExerciseId(editGoal.exerciseId ?? "");
      setMetric(editGoal.metric);
      setTargetValue(String(editGoal.targetValue));
      setDeadline(editGoal.deadline ? editGoal.deadline.slice(0, 10) : "");
      setSelectedMeasurementKey(editGoal.measurementKey ?? "");
      setExerciseSearch("");
    }
  }, [editGoal]);

  const filteredExercises = useMemo(() => {
    if (!exerciseSearch.trim()) return exercises.slice(0, 40);
    const q = exerciseSearch.toLowerCase();
    return exercises.filter((e) => e.name.toLowerCase().includes(q)).slice(0, 40);
  }, [exercises, exerciseSearch]);

  const selectedExercise = exercises.find((e) => e.id === selectedExerciseId);

  function reset() {
    setGoalType("EXERCISE");
    setExerciseSearch("");
    setSelectedExerciseId("");
    setMetric("REPS");
    setTargetValue("");
    setDeadline("");
    setSelectedMeasurementKey("");
  }

  async function handleSubmit() {
    const tv = parseFloat(targetValue);
    if (isNaN(tv) || tv <= 0) return;

    if (goalType === "EXERCISE" && !selectedExerciseId) return;
    if (goalType === "MEASUREMENT" && !selectedMeasurementKey) return;

    if (isEditing && editGoal) {
      await updateGoal.mutateAsync({
        id: editGoal.id,
        exerciseId: goalType === "EXERCISE" ? selectedExerciseId : undefined,
        measurementKey: goalType === "MEASUREMENT" ? selectedMeasurementKey : undefined,
        metric: goalType === "MEASUREMENT" ? "VALUE" : metric,
        targetValue: tv,
        deadline: deadline || null,
      });
    } else {
      await createGoal.mutateAsync({
        type: goalType,
        exerciseId: goalType === "EXERCISE" ? selectedExerciseId : undefined,
        measurementKey: goalType === "MEASUREMENT" ? selectedMeasurementKey : undefined,
        metric: goalType === "MEASUREMENT" ? "VALUE" : metric,
        targetValue: tv,
        deadline: deadline || undefined,
      });
    }

    reset();
    onOpenChange(false);
  }

  const canSubmit =
    parseFloat(targetValue) > 0 &&
    (goalType === "EXERCISE" ? !!selectedExerciseId : !!selectedMeasurementKey);

  const isPending = createGoal.isPending || updateGoal.isPending;

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <SheetContent
        side="bottom"
        className="bg-navy-light border-glass-border rounded-t-2xl pb-safe max-h-[90vh] flex flex-col overflow-hidden"
      >
        <SheetHeader>
          <SheetTitle>{isEditing ? "Edit Goal" : "New Goal"}</SheetTitle>
        </SheetHeader>

        <div className="overflow-y-auto flex-1 px-4 space-y-5 py-2">
          {/* Goal type toggle */}
          <div>
            <p className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wide">
              Type
            </p>
            <div className="flex gap-2">
              {(["EXERCISE", "MEASUREMENT"] as GoalType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setGoalType(t)}
                  className={cn(
                    "flex-1 py-2 rounded-lg text-sm font-medium transition-colors",
                    goalType === t
                      ? "bg-cyan text-navy"
                      : "bg-white/[0.06] text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t === "EXERCISE" ? "Exercise" : "Measurement"}
                </button>
              ))}
            </div>
          </div>

          {/* Exercise picker */}
          {goalType === "EXERCISE" && (
            <div>
              <p className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wide">
                Exercise
              </p>
              {selectedExercise ? (
                <div className="flex items-center justify-between glass rounded-lg px-3 py-2.5">
                  <div>
                    <p className="text-sm font-medium">{selectedExercise.name}</p>
                    <p className="text-xs text-muted-foreground capitalize">
                      {selectedExercise.muscleGroup.toLowerCase()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setSelectedExerciseId(""); setExerciseSearch(""); }}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={exerciseSearch}
                    onChange={(e) => setExerciseSearch(e.target.value)}
                    placeholder="Search exercises..."
                    className="w-full bg-white/[0.06] border border-glass-border rounded-lg px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-cyan/50"
                  />
                  <div className="max-h-40 overflow-y-auto rounded-lg divide-y divide-white/[0.04] border border-glass-border">
                    {filteredExercises.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => setSelectedExerciseId(ex.id)}
                        className="w-full flex items-center justify-between px-3 py-2 hover:bg-white/[0.04] text-left"
                      >
                        <span className="text-sm">{ex.name}</span>
                        <span className="text-xs text-muted-foreground capitalize">
                          {ex.muscleGroup.toLowerCase()}
                        </span>
                      </button>
                    ))}
                    {filteredExercises.length === 0 && (
                      <p className="px-3 py-3 text-sm text-muted-foreground">No exercises found</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Measurement category picker */}
          {goalType === "MEASUREMENT" && (
            <div>
              <p className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wide">
                Measurement
              </p>
              <div className="divide-y divide-white/[0.04] border border-glass-border rounded-lg">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedMeasurementKey(cat.key)}
                    className={cn(
                      "w-full flex items-center justify-between px-3 py-2.5 text-left transition-colors",
                      selectedMeasurementKey === cat.key
                        ? "bg-cyan/10 text-cyan"
                        : "hover:bg-white/[0.04]",
                    )}
                  >
                    <span className="text-sm">{cat.label}</span>
                    <span className="text-xs text-muted-foreground">{cat.unit}</span>
                  </button>
                ))}
                {categories.length === 0 && (
                  <p className="px-3 py-3 text-sm text-muted-foreground">
                    No measurement categories found. Add one in the Body tab first.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Metric (exercise only) */}
          {goalType === "EXERCISE" && (
            <div>
              <p className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wide">
                Metric
              </p>
              <div className="flex gap-2">
                {(["REPS", "WEIGHT"] as GoalMetric[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMetric(m)}
                    className={cn(
                      "flex-1 py-2 rounded-lg text-sm font-medium transition-colors",
                      metric === m
                        ? "bg-cyan text-navy"
                        : "bg-white/[0.06] text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {m === "REPS" ? "Reps" : "Weight"}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Target value */}
          <div>
            <p className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wide">
              Target{" "}
              {goalType === "EXERCISE"
                ? metric === "REPS"
                  ? "(reps)"
                  : "(weight)"
                : selectedMeasurementKey
                  ? `(${categories.find((c) => c.key === selectedMeasurementKey)?.unit ?? ""})`
                  : ""}
            </p>
            <input
              type="number"
              inputMode="decimal"
              value={targetValue}
              onChange={(e) => setTargetValue(e.target.value)}
              placeholder="e.g. 14"
              className="w-full bg-white/[0.06] border border-glass-border rounded-lg px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-cyan/50"
            />
          </div>

          {/* Deadline */}
          <div>
            <p className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wide">
              Deadline (optional)
            </p>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full bg-white/[0.06] border border-glass-border rounded-lg px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-cyan/50 [color-scheme:dark]"
            />
          </div>
        </div>

        <div className="px-4 pb-4 pt-2">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit || isPending}
            className="w-full bg-cyan text-navy font-semibold py-3 rounded-xl text-sm disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
          >
            {isPending ? "Saving…" : isEditing ? "Update Goal" : "Save Goal"}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ── Main Page ─────────────────────────────────────────────────

export default function GoalsPage() {
  const { data: goals, isLoading } = useGoals();
  const deleteGoal = useDeleteGoal();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editGoal, setEditGoal] = useState<Goal | null>(null);

  function handleEdit(goal: Goal) {
    setEditGoal(goal);
    setSheetOpen(true);
  }

  function handleSheetChange(open: boolean) {
    setSheetOpen(open);
    if (!open) setEditGoal(null);
  }

  const { exerciseGroups, measurementGoals } = useMemo(() => {
    if (!goals) return { exerciseGroups: [], measurementGoals: [] };

    const exerciseMap = new Map<
      string,
      { exerciseName: string; muscleGroup: string | null; goals: Goal[] }
    >();

    for (const goal of goals) {
      if (goal.type === "EXERCISE" && goal.exerciseId) {
        if (!exerciseMap.has(goal.exerciseId)) {
          exerciseMap.set(goal.exerciseId, {
            exerciseName: goal.exerciseName ?? goal.exerciseId,
            muscleGroup: goal.muscleGroup,
            goals: [],
          });
        }
        exerciseMap.get(goal.exerciseId)!.goals.push(goal);
      }
    }

    const exerciseGroups = Array.from(exerciseMap.values()).sort((a, b) =>
      a.exerciseName.localeCompare(b.exerciseName),
    );

    const measurementGoals = goals.filter((g) => g.type === "MEASUREMENT");

    return { exerciseGroups, measurementGoals };
  }, [goals]);

  const totalGoals = goals?.length ?? 0;
  const achievedGoals = goals?.filter((g) => {
    const { achieved } = goalProgress(g);
    return achieved;
  }).length ?? 0;

  return (
    <div className="p-4 space-y-4 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Goals</h1>
          {!isLoading && totalGoals > 0 && (
            <p className="text-xs text-muted-foreground mt-0.5">
              {achievedGoals} of {totalGoals} achieved
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => { setEditGoal(null); setSheetOpen(true); }}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground bg-white/[0.06] px-3 py-1.5 rounded-lg"
        >
          <Plus className="h-3.5 w-3.5" />
          New goal
        </button>
      </div>

      {/* Loading */}
      {isLoading && (
        <>
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full bg-white/[0.05] rounded-xl" />
          ))}
        </>
      )}

      {/* Empty state */}
      {!isLoading && totalGoals === 0 && (
        <div className="glass rounded-xl p-8 flex flex-col items-center gap-3 text-center">
          <Trophy className="h-8 w-8 text-muted-foreground/40" />
          <div>
            <p className="text-sm font-medium">No goals yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              Set an exercise or measurement goal to track your progress.
            </p>
          </div>
          <button
            type="button"
            onClick={() => { setEditGoal(null); setSheetOpen(true); }}
            className="flex items-center gap-1.5 text-sm text-cyan hover:text-cyan/80 mt-1"
          >
            <Plus className="h-4 w-4" />
            Add your first goal
          </button>
        </div>
      )}

      {/* Exercise goal groups */}
      {exerciseGroups.map((group) => (
        <ExerciseGoalGroup
          key={group.exerciseName}
          exerciseName={group.exerciseName}
          muscleGroup={group.muscleGroup}
          goals={group.goals}
          onEdit={handleEdit}
          onDelete={(id) => deleteGoal.mutate(id)}
        />
      ))}

      {/* Measurement goals */}
      {measurementGoals.map((goal) => (
        <MeasurementGoalCard
          key={goal.id}
          goal={goal}
          onEdit={handleEdit}
          onDelete={(id) => deleteGoal.mutate(id)}
        />
      ))}

      {/* Overdue notice */}
      {!isLoading && goals && goals.some((g) => {
        const { status } = goalProgress(g);
        return status === "overdue";
      }) && (
        <div className="glass rounded-xl p-3 flex items-center gap-2 border border-red-400/20">
          <Clock className="h-4 w-4 text-red-400 shrink-0" />
          <p className="text-xs text-red-300">Some goals are past their deadline.</p>
        </div>
      )}

      <AddGoalSheet open={sheetOpen} onOpenChange={handleSheetChange} editGoal={editGoal} />
    </div>
  );
}
