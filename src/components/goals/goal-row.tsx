import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import type { Goal } from "@/hooks/use-goals";
import { formatDateOnly, localDateString } from "@/lib/date";
import {
  addDays,
  addMonths,
  currentValueLabel,
  deadlineLabel,
  goalProgress,
  goalUnit,
  reachedLabel,
  withUnit,
  type GoalStatus,
} from "@/lib/goal-progress";
import { cn } from "@/lib/utils";

export type GoalRowHandlers = {
  onEdit: (goal: Goal) => void;
  onDelete: (id: string) => void;
  onSetDeadline: (id: string, deadline: string | null) => void;
};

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

/** One goal: its target, progress and deadline, with ways to change them. */
export function GoalRow({
  goal,
  onEdit,
  onDelete,
  onSetDeadline,
}: { goal: Goal } & GoalRowHandlers) {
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
