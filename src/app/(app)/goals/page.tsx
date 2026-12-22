"use client";

import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import {
  Plus,
  Trash2,
  Target,
  Trophy,
  Pencil,
  ArrowDown,
  ArrowUp,
  ChevronDown,
} from "lucide-react";
import { useGoals, useCreateGoal, useUpdateGoal, useDeleteGoal } from "@/hooks/use-goals";
import type { Goal, GoalMetric, GoalType } from "@/hooks/use-goals";
import { useExercises } from "@/hooks/use-exercises";
import { useMeasurementCategories } from "@/hooks/use-measurements";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { UndoToast } from "@/components/workout/undo-toast";
import { cn } from "@/lib/utils";
import { formatDateOnly, localDateString } from "@/lib/date";
import {
  addDays,
  addMonths,
  buildGoalCards,
  currentValueLabel,
  deadlineLabel,
  goalProgress,
  goalUnit,
  groupGoals,
  reachedLabel,
  withUnit,
  type GoalCard,
  type GoalSection,
  type GoalStatus,
} from "@/lib/goal-progress";

// ── helpers ──────────────────────────────────────────────────

function formatDeadline(dateStr: string): string {
  return formatDateOnly(dateStr.slice(0, 10), {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const statusColors: Record<GoalStatus, string> = {
  achieved: "bg-success",
  overdue: "bg-destructive",
  warning: "bg-destructive",
  active: "bg-primary",
};

const statusTextColors: Record<GoalStatus, string> = {
  achieved: "text-success",
  overdue: "text-destructive",
  warning: "text-destructive",
  active: "text-primary",
};

/** Ways to push a missed deadline out, counted from today. */
const EXTENSIONS: { label: string; from: (today: string) => string }[] = [
  { label: "2 wks", from: (today) => addDays(today, 14) },
  { label: "1 mo", from: (today) => addMonths(today, 1) },
  { label: "3 mo", from: (today) => addMonths(today, 3) },
];

// ── sub-components ───────────────────────────────────────────

function GoalRow({
  goal,
  onEdit,
  onDelete,
  onSetDeadline,
}: {
  goal: Goal;
  onEdit: (goal: Goal) => void;
  onDelete: (id: string) => void;
  onSetDeadline: (id: string, deadline: string | null) => void;
}) {
  const { pct, achieved, status, direction, remaining, slippedBy, daysLeft } = goalProgress(goal);
  const isMeasurement = goal.type === "MEASUREMENT";
  const DirectionIcon = direction === "down" ? ArrowDown : ArrowUp;

  return (
    <div className="space-y-2 py-3 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex items-center gap-x-2 gap-y-0.5 flex-wrap">
          <span className="flex items-center gap-1 text-sm font-medium">
            {isMeasurement && (
              <DirectionIcon
                className="h-3.5 w-3.5 text-muted-foreground"
                aria-label={direction === "down" ? "Decrease to" : "Increase to"}
              />
            )}
            {withUnit(goal.targetValue, goal)}
          </span>
          {isMeasurement && goal.startValue != null && goal.currentValue != null && (
            <span className="text-xs text-muted-foreground">from {goal.startValue}</span>
          )}
          {goal.deadline && (
            <span className="text-xs text-muted-foreground">
              by {formatDeadline(goal.deadline)}
            </span>
          )}
        </div>
        <div className="flex items-center shrink-0 -my-1.5 -mr-2">
          <button
            type="button"
            aria-label="Edit goal"
            onClick={() => onEdit(goal)}
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-white/[0.06]"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Delete goal"
            onClick={() => onDelete(goal.id)}
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-x-3 gap-y-0.5 flex-wrap text-xs">
        {goal.currentValue != null ? (
          <span className="text-muted-foreground">
            {currentValueLabel(goal.metric)}{" "}
            <span className={cn("font-medium", slippedBy == null ? statusTextColors[status] : "text-foreground")}>
              <span className="tabular-nums">{goal.currentValue}</span> {goalUnit(goal)}
            </span>
            {!achieved && remaining != null && <> · {withUnit(remaining, goal)} to go</>}
            {slippedBy != null && <> · {withUnit(slippedBy, goal)} off target</>}
          </span>
        ) : (
          <span className="text-muted-foreground italic">
            {isMeasurement ? "Log a measurement to start tracking" : "Complete a set to start tracking"}
          </span>
        )}
        {achieved ? (
          <span className={cn("font-medium", statusTextColors.achieved)}>
            {goal.reachedAt ? reachedLabel(goal.reachedAt) : "Goal reached!"}
          </span>
        ) : (
          daysLeft != null && (
            <span className={cn("font-medium", status === "active" ? "text-muted-foreground" : statusTextColors[status])}>
              {deadlineLabel(daysLeft)}
            </span>
          )
        )}
      </div>

      {/* Progress bar */}
      <div
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 w-full bg-white/[0.06] rounded-full overflow-hidden"
      >
        <div
          className={cn("h-full rounded-full transition-all", statusColors[status])}
          style={{ width: `${pct}%` }}
        />
      </div>

      {status === "overdue" && (
        <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
          <span className="text-xs text-muted-foreground mr-0.5">Extend</span>
          {EXTENSIONS.map((ext) => (
            <button
              key={ext.label}
              type="button"
              onClick={() => onSetDeadline(goal.id, ext.from(localDateString()))}
              className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-foreground hover:bg-white/[0.1]"
            >
              {ext.label}
            </button>
          ))}
          <button
            type="button"
            aria-label="Remove deadline"
            onClick={() => onSetDeadline(goal.id, null)}
            className="ml-auto px-1 py-1 text-xs text-muted-foreground hover:text-foreground"
          >
            No deadline
          </button>
        </div>
      )}
    </div>
  );
}

type RowHandlers = {
  onEdit: (goal: Goal) => void;
  onDelete: (id: string) => void;
  onSetDeadline: (id: string, deadline: string | null) => void;
};

function GoalCardView({ card, ...handlers }: { card: GoalCard } & RowHandlers) {
  if (card.kind === "measurement") {
    return (
      <div className="bg-card rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <Target className="h-4 w-4 text-violet-400 shrink-0" />
          <div>
            <p className="text-sm font-semibold">
              {card.goal.measurementLabel ?? card.goal.measurementKey}
            </p>
            <p className="text-xs text-muted-foreground">Measurement goal</p>
          </div>
        </div>
        <GoalRow goal={card.goal} {...handlers} />
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <Target className="h-4 w-4 text-primary shrink-0" />
        <div>
          <p className="text-sm font-semibold">{card.exerciseName}</p>
          {card.muscleGroup && (
            <p className="text-xs text-muted-foreground capitalize">
              {card.muscleGroup.toLowerCase()}
            </p>
          )}
        </div>
      </div>
      <div className="divide-y divide-white/[0.05]">
        {card.goals.map((goal) => (
          <GoalRow key={goal.id} goal={goal} {...handlers} />
        ))}
      </div>
    </div>
  );
}

const sectionTitles: Record<GoalSection, string> = {
  attention: "Needs attention",
  active: "In progress",
  achieved: "Achieved",
};

function GoalSectionView({
  section,
  goals,
  collapsed,
  onToggle,
  ...handlers
}: {
  section: GoalSection;
  goals: Goal[];
  /** Set only for a section the user can fold away. */
  collapsed?: boolean;
  onToggle?: () => void;
} & RowHandlers) {
  const cards = useMemo(() => buildGoalCards(goals), [goals]);
  if (goals.length === 0) return null;

  const heading = (
    <>
      {section === "attention" && <span className="h-1.5 w-1.5 rounded-full bg-destructive" />}
      <span>{sectionTitles[section]}</span>
      <span className="tabular-nums">{goals.length}</span>
    </>
  );
  const headingClass =
    "flex items-center gap-1.5 text-xs font-medium text-muted-foreground";

  return (
    <section className="space-y-3">
      {onToggle ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          className={cn(headingClass, "w-full py-1 hover:text-foreground")}
        >
          {heading}
          <ChevronDown
            className={cn("ml-auto h-4 w-4 transition-transform", !collapsed && "rotate-180")}
          />
        </button>
      ) : (
        <h2 className={headingClass}>{heading}</h2>
      )}
      {!collapsed &&
        cards.map((card) => <GoalCardView key={card.key} card={card} {...handlers} />)}
    </section>
  );
}

// ── Add Goal Sheet ────────────────────────────────────────────

function AddGoalBody({
  editGoal,
  onClose,
}: {
  editGoal?: Goal | null;
  onClose: () => void;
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

  const filteredExercises = useMemo(() => {
    if (!exerciseSearch.trim()) return exercises.slice(0, 40);
    const q = exerciseSearch.toLowerCase();
    return exercises.filter((e) => e.name.toLowerCase().includes(q)).slice(0, 40);
  }, [exercises, exerciseSearch]);

  const selectedExercise = exercises.find((e) => e.id === selectedExerciseId);

  async function handleSubmit() {
    const tv = parseFloat(targetValue);
    if (isNaN(tv) || tv <= 0) return;

    if (goalType === "EXERCISE" && !selectedExerciseId) return;
    if (goalType === "MEASUREMENT" && !selectedMeasurementKey) return;

    try {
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
    } catch {
      return; // Keep the form open; the mutation cache shows the error toast.
    }

    onClose();
  }

  const canSubmit =
    parseFloat(targetValue) > 0 &&
    (goalType === "EXERCISE" ? !!selectedExerciseId : !!selectedMeasurementKey);

  const isPending = createGoal.isPending || updateGoal.isPending;

  return (
    <div className="flex flex-col overflow-hidden flex-1">
      <div className="overflow-y-auto flex-1 px-4 space-y-5 py-2">
          {/* Goal type toggle */}
          <div>
            <p className="text-xs text-muted-foreground mb-2 font-medium">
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
                      ? "bg-foreground text-background"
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
              <p className="text-xs text-muted-foreground mb-2 font-medium">
                Exercise
              </p>
              {selectedExercise ? (
                <div className="flex items-center justify-between bg-card rounded-lg px-3 py-2.5">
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
                    className="w-full bg-white/[0.06] border border-border rounded-lg px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                  />
                  <div className="max-h-40 overflow-y-auto rounded-lg divide-y divide-white/[0.04] border border-border">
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
              <p className="text-xs text-muted-foreground mb-2 font-medium">
                Measurement
              </p>
              <div className="divide-y divide-white/[0.04] border border-border rounded-lg">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedMeasurementKey(cat.key)}
                    className={cn(
                      "w-full flex items-center justify-between px-3 py-2.5 text-left transition-colors",
                      selectedMeasurementKey === cat.key
                        ? "bg-primary/10 text-primary"
                        : "hover:bg-white/[0.04]",
                    )}
                  >
                    <span className="text-sm">{cat.label}</span>
                    <span className="text-xs text-muted-foreground">{cat.unit}</span>
                  </button>
                ))}
                {categories.length === 0 && (
                  <p className="px-3 py-3 text-sm text-muted-foreground">
                    Pick what to track in the Body tab first.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Metric (exercise only) */}
          {goalType === "EXERCISE" && (
            <div>
              <p className="text-xs text-muted-foreground mb-2 font-medium">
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
                        ? "bg-foreground text-background"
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
            <p className="text-xs text-muted-foreground mb-2 font-medium">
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
              onFocus={(e) => e.target.select()}
              value={targetValue}
              onChange={(e) => setTargetValue(e.target.value)}
              placeholder="e.g. 14"
              className="w-full bg-white/[0.06] border border-border rounded-lg px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
          </div>

          {/* Deadline */}
          <div>
            <p className="text-xs text-muted-foreground mb-2 font-medium">
              Deadline (optional)
            </p>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full bg-white/[0.06] border border-border rounded-lg px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 [color-scheme:dark]"
            />
          </div>
        </div>

      <div className="px-4 pb-4 pt-2">
        <Button
          type="button"
          onClick={handleSubmit}
          pending={isPending}
          disabled={!canSubmit}
          className="h-11 w-full rounded-xl"
        >
          {isPending ? "Saving…" : isEditing ? "Update Goal" : "Save Goal"}
        </Button>
      </div>
    </div>
  );
}

function AddGoalSheet({
  open,
  onOpenChange,
  editGoal,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editGoal?: Goal | null;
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
        <AddGoalBody
          key={editGoal?.id ?? "new"}
          editGoal={editGoal}
          onClose={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  );
}

// ── Main Page ─────────────────────────────────────────────────

export default function GoalsPage() {
  const { data: goals, isLoading } = useGoals();
  const { mutate: removeGoal } = useDeleteGoal();
  const { mutate: updateGoal } = useUpdateGoal();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editGoal, setEditGoal] = useState<Goal | null>(null);
  const [achievedToggled, setAchievedToggled] = useState<boolean | null>(null);

  // Deleting waits out the undo window before it reaches the server, and the
  // goal stays out of the list meanwhile.
  const [hiddenIds, setHiddenIds] = useState<ReadonlySet<string>>(new Set());
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const pendingDeleteRef = useRef<string | null>(null);

  const unhide = useCallback((id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const commitPendingDelete = useCallback(() => {
    const id = pendingDeleteRef.current;
    if (!id) return;
    pendingDeleteRef.current = null;
    setPendingDeleteId(null);
    removeGoal(id, { onError: () => unhide(id) });
  }, [removeGoal, unhide]);

  // Leaving the page (or the tab unmounting) must not turn "delete" into "keep".
  useEffect(() => commitPendingDelete, [commitPendingDelete]);

  function handleDelete(id: string) {
    commitPendingDelete();
    pendingDeleteRef.current = id;
    setPendingDeleteId(id);
    setHiddenIds((prev) => new Set(prev).add(id));
  }

  function handleUndoDelete() {
    const id = pendingDeleteRef.current;
    pendingDeleteRef.current = null;
    setPendingDeleteId(null);
    if (id) unhide(id);
  }

  function handleSetDeadline(id: string, deadline: string | null) {
    updateGoal({ id, deadline });
  }

  function handleEdit(goal: Goal) {
    setEditGoal(goal);
    setSheetOpen(true);
  }

  function handleSheetChange(open: boolean) {
    setSheetOpen(open);
    if (!open) setEditGoal(null);
  }

  const visibleGoals = useMemo(
    () => goals?.filter((g) => !hiddenIds.has(g.id)) ?? [],
    [goals, hiddenIds],
  );
  const sections = useMemo(() => groupGoals(visibleGoals), [visibleGoals]);

  const totalGoals = visibleGoals.length;
  const achievedGoals = sections.achieved.length;
  // With nothing else to look at, show the achieved goals rather than an empty page.
  const achievedOpen =
    achievedToggled ?? sections.attention.length + sections.active.length === 0;

  const handlers = {
    onEdit: handleEdit,
    onDelete: handleDelete,
    onSetDeadline: handleSetDeadline,
  };

  return (
    <div className="p-4 space-y-4">
      <header className="page-bar -mx-4 -mt-4 px-4 pt-5 pb-3 flex h-9 box-content items-center justify-between">
        <div className="flex items-baseline gap-2">
          <h1 className="text-lg font-bold leading-tight">Goals</h1>
          {!isLoading && totalGoals > 0 && (
            <p className="text-xs text-muted-foreground">
              {achievedGoals} of {totalGoals} achieved
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => { setEditGoal(null); setSheetOpen(true); }}
          className="flex h-9 items-center gap-1.5 rounded-full bg-secondary px-4 text-sm font-semibold text-foreground active:bg-white/15"
        >
          <Plus className="h-3.5 w-3.5" />
          New goal
        </button>
      </header>

      {/* Loading */}
      {isLoading && (
        <div role="status" aria-label="Loading goals" className="space-y-3">
          <Skeleton className="h-4 w-24" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-card rounded-xl p-4 space-y-4">
              <Skeleton className="h-5 w-40" />
              <div className="space-y-2">
                <div className="flex justify-between">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-4 w-12" />
                </div>
                <Skeleton className="h-1.5 w-full rounded-full" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && totalGoals === 0 && (
        <div className="bg-card rounded-xl p-8 flex flex-col items-center gap-3 text-center">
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
            className="flex items-center gap-1.5 text-sm text-primary hover:text-primary/80 mt-1"
          >
            <Plus className="h-4 w-4" />
            Add your first goal
          </button>
        </div>
      )}

      {!isLoading && (
        <>
          <GoalSectionView section="attention" goals={sections.attention} {...handlers} />
          <GoalSectionView section="active" goals={sections.active} {...handlers} />
          <GoalSectionView
            section="achieved"
            goals={sections.achieved}
            collapsed={!achievedOpen}
            onToggle={() => setAchievedToggled(!achievedOpen)}
            {...handlers}
          />
        </>
      )}

      {pendingDeleteId && (
        <UndoToast
          key={pendingDeleteId}
          message="Goal deleted"
          onUndo={handleUndoDelete}
          onDismiss={commitPendingDelete}
          className="bottom-[calc(5.25rem+env(safe-area-inset-bottom))]"
        />
      )}

      <AddGoalSheet open={sheetOpen} onOpenChange={handleSheetChange} editGoal={editGoal} />
    </div>
  );
}
