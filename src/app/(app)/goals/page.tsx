"use client";

import { useMemo, useState } from "react";
import { Plus, Trophy } from "lucide-react";
import type { GoalRowHandlers } from "@/components/goals/goal-row";
import { GoalSectionView } from "@/components/goals/goal-section";
import { GoalSheet } from "@/components/goals/goal-sheet";
import { LoadError, loadFailed } from "@/components/layout/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { UndoToast } from "@/components/workout/undo-toast";
import { useDelayedDelete } from "@/hooks/use-delayed-delete";
import { useDeleteGoal, useGoals, useUpdateGoal, type Goal } from "@/hooks/use-goals";
import { groupGoals } from "@/lib/goal-progress";

function GoalsSkeleton() {
  return (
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
  );
}

function NoGoals({ onAdd }: { onAdd: () => void }) {
  return (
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
        onClick={onAdd}
        className="flex items-center gap-1.5 text-sm text-primary hover:text-primary/80 mt-1"
      >
        <Plus className="h-4 w-4" />
        Add your first goal
      </button>
    </div>
  );
}

export default function GoalsPage() {
  const goalsQuery = useGoals();
  const { data: goals } = goalsQuery;
  const failed = loadFailed(goalsQuery);
  const { mutate: removeGoal } = useDeleteGoal();
  const { mutate: updateGoal } = useUpdateGoal();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editGoal, setEditGoal] = useState<Goal | null>(null);
  const [achievedToggled, setAchievedToggled] = useState<boolean | null>(null);

  const deletion = useDelayedDelete(removeGoal, "pending-goal-delete");

  function openSheet(goal: Goal | null) {
    setEditGoal(goal);
    setSheetOpen(true);
  }

  function handleSheetChange(open: boolean) {
    setSheetOpen(open);
    if (!open) setEditGoal(null);
  }

  const visibleGoals = useMemo(
    () => goals?.filter((g) => !deletion.hiddenIds.has(g.id)) ?? [],
    [goals, deletion.hiddenIds],
  );
  const sections = useMemo(() => groupGoals(visibleGoals), [visibleGoals]);

  const totalGoals = visibleGoals.length;
  const achievedGoals = sections.achieved.length;
  // With nothing else to look at, show the achieved goals rather than an empty page.
  const achievedOpen =
    achievedToggled ?? sections.attention.length + sections.active.length === 0;

  const handlers: GoalRowHandlers = {
    onEdit: openSheet,
    onDelete: deletion.start,
    onSetDeadline: (id, deadline) => updateGoal({ id, deadline }),
  };

  return (
    <div className="p-4 space-y-4">
      <header className="page-bar -mx-4 -mt-4 px-4 pt-5 pb-3 flex h-9 box-content items-center justify-between">
        <div className="flex items-baseline gap-2">
          <h1 className="text-lg font-bold leading-tight">Goals</h1>
          {totalGoals > 0 && (
            <p className="text-xs text-muted-foreground">
              {achievedGoals} of {totalGoals} achieved
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => openSheet(null)}
          className="flex h-9 items-center gap-1.5 rounded-full bg-secondary px-4 text-sm font-semibold text-foreground active:bg-white/15"
        >
          <Plus className="h-3.5 w-3.5" />
          New goal
        </button>
      </header>

      {failed && (
        <LoadError title="Couldn't load your goals" onRetry={() => goalsQuery.refetch()} />
      )}
      {!goals && !failed && <GoalsSkeleton />}
      {goals && totalGoals === 0 && <NoGoals onAdd={() => openSheet(null)} />}
      {goals && (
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

      {deletion.pendingId && (
        <UndoToast
          key={deletion.pendingId}
          message="Goal deleted"
          onUndo={deletion.undo}
          onDismiss={deletion.commit}
          className="bottom-[calc(5.25rem+env(safe-area-inset-bottom))]"
        />
      )}

      <GoalSheet open={sheetOpen} onOpenChange={handleSheetChange} editGoal={editGoal} />
    </div>
  );
}
