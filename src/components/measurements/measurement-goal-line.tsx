"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronRight, Trophy } from "lucide-react";
import type { Goal } from "@/hooks/use-goals";
import { deadlineLabel, goalProgress, reachedLabel, withUnit } from "@/lib/goal-progress";
import { cn } from "@/lib/utils";

/**
 * A measurement's goal under its latest value: the target, how far along it is
 * and how long is left. Tapping it opens Goals, where it can be edited.
 */
export function MeasurementGoalLine({ goal }: { goal: Goal }) {
  const { pct, achieved, status, direction, remaining, slippedBy, daysLeft } = goalProgress(goal);
  const Arrow = direction === "down" ? ArrowDown : ArrowUp;
  const tone =
    status === "achieved"
      ? "text-success"
      : status === "overdue"
        ? "text-destructive"
        : status === "warning"
          ? "text-destructive"
          : "text-muted-foreground";
  const bar =
    status === "achieved"
      ? "bg-success"
      : status === "overdue"
        ? "bg-destructive"
        : status === "warning"
          ? "bg-destructive"
          : "bg-primary";

  return (
    <Link
      href="/goals"
      aria-label={`Goal: ${direction === "down" ? "down" : "up"} to ${withUnit(goal.targetValue, goal)}, ${Math.round(pct)}% there. Open goals`}
      className="block space-y-1.5 rounded-lg bg-white/[0.03] px-3 py-2"
    >
      <div className="flex items-center gap-1.5 text-xs">
        <Trophy className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
        <span className="flex items-center gap-1 font-medium">
          Goal
          {goal.startValue != null && <Arrow className="h-3 w-3 text-muted-foreground" aria-hidden />}
          <span className="tabular-nums">{withUnit(goal.targetValue, goal)}</span>
        </span>
        <span className={cn("ml-auto", tone)}>
          {achieved
            ? goal.reachedAt
              ? reachedLabel(goal.reachedAt)
              : "Goal reached!"
            : goal.currentValue == null
              ? "Log an entry to start"
              : daysLeft != null
                ? deadlineLabel(daysLeft)
                : remaining != null
                  ? `${withUnit(remaining, goal)} to go`
                  : null}
        </span>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
      </div>
      <div
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1 w-full overflow-hidden rounded-full bg-white/[0.06]"
      >
        <div className={cn("h-full rounded-full transition-all", bar)} style={{ width: `${pct}%` }} />
      </div>
      {!achieved && daysLeft != null && remaining != null && (
        <p className="text-[11px] text-muted-foreground">{withUnit(remaining, goal)} to go</p>
      )}
      {slippedBy != null && (
        <p className="text-[11px] text-muted-foreground">Now {withUnit(slippedBy, goal)} off target</p>
      )}
    </Link>
  );
}
