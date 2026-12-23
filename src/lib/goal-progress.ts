import type { Goal } from "@/hooks/use-goals";
import { diffDateOnlyDays, formatDateOnly, localDateString, parseDateOnlyUTC, utcDateString } from "@/lib/date";

export type GoalStatus = "achieved" | "overdue" | "warning" | "active";
export type GoalDirection = "up" | "down";

/** A goal due within this many days is flagged as due soon. */
export const DUE_SOON_DAYS = 7;

type ProgressGoal = Pick<
  Goal,
  "type" | "metric" | "targetValue" | "currentValue" | "startValue" | "deadline"
> & { reachedAt?: string | null };

/**
 * "down" for a measurement goal whose target sits below where the user
 * started (e.g. body weight 90 → 80); everything else is a climb.
 */
export function goalDirection(goal: Pick<Goal, "type" | "targetValue" | "startValue">): GoalDirection {
  return goal.type === "MEASUREMENT" && goal.startValue != null && goal.targetValue < goal.startValue
    ? "down"
    : "up";
}

/** Days from `today` until the deadline; negative once it has passed. */
export function daysUntil(deadline: string, today: string = localDateString()): number {
  return diffDateOnlyDays(today, deadline.slice(0, 10));
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const clampPct = (n: number) => Math.max(0, Math.min(100, n));

export type GoalProgress = {
  /** 0–100, how far along the bar is. */
  pct: number;
  achieved: boolean;
  status: GoalStatus;
  direction: GoalDirection;
  /** Distance still to cover; 0 once achieved, null with no result yet. */
  remaining: number | null;
  /**
   * For a goal reached earlier whose latest result no longer meets the target
   * (a measurement that drifted back): how far off it is now. Null otherwise.
   */
  slippedBy: number | null;
  /** Days until the deadline (negative = overdue); null without a deadline. */
  daysLeft: number | null;
};

export function goalProgress(goal: ProgressGoal, today: string = localDateString()): GoalProgress {
  const direction = goalDirection(goal);
  const { currentValue: current, targetValue: target } = goal;
  const daysLeft = goal.deadline ? daysUntil(goal.deadline, today) : null;

  const meetsTarget =
    current != null && (direction === "down" ? current <= target : current >= target);
  const achieved = meetsTarget || goal.reachedAt != null;
  const slippedBy = achieved && !meetsTarget && current != null ? round2(Math.abs(target - current)) : null;

  let status: GoalStatus = "active";
  if (achieved) status = "achieved";
  else if (daysLeft != null && daysLeft < 0) status = "overdue";
  else if (daysLeft != null && daysLeft <= DUE_SOON_DAYS) status = "warning";

  let pct = 0;
  if (achieved) {
    pct = 100;
  } else if (current != null) {
    const start = goal.type === "MEASUREMENT" ? goal.startValue : null;
    if (start == null) {
      // Exercise goals count up from zero.
      pct = clampPct((current / target) * 100);
    } else {
      const span = Math.abs(target - start);
      const travelled = direction === "down" ? start - current : current - start;
      pct = span === 0 ? 0 : clampPct((travelled / span) * 100);
    }
  }

  const remaining = current == null ? null : achieved ? 0 : round2(Math.abs(target - current));

  return { pct, achieved, status, direction, remaining, slippedBy, daysLeft };
}

/**
 * The day of the first result that met the target, oldest first in `results`;
 * null if none did. A "down" goal is met at or below the target.
 */
export function firstReachedDate(
  results: { date: string; value: number }[],
  targetValue: number,
  direction: GoalDirection,
): string | null {
  for (const { date, value } of results) {
    if (direction === "down" ? value <= targetValue : value >= targetValue) return date;
  }
  return null;
}

/** "Reached Dec 8", with the year when it isn't this year's. */
export function reachedLabel(reachedAt: string, today: string = localDateString()): string {
  const sameYear = reachedAt.slice(0, 4) === today.slice(0, 4);
  return `Reached ${formatDateOnly(reachedAt, { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) })}`;
}

// ── labels ───────────────────────────────────────────────────

export function goalUnit(goal: Pick<Goal, "metric" | "unit">): string {
  // "s" for a timed exercise, whose sets keep their seconds as reps.
  if (goal.metric === "REPS") return goal.unit ?? "reps";
  if (goal.metric === "WEIGHT") return goal.unit ?? "lb";
  return goal.unit ?? "";
}

export function withUnit(value: number, goal: Pick<Goal, "metric" | "unit">): string {
  return `${value} ${goalUnit(goal)}`.trim();
}

/** What `currentValue` is for this goal, e.g. "Best set". */
export function currentValueLabel(metric: Goal["metric"]): string {
  if (metric === "REPS") return "Best set";
  if (metric === "WEIGHT") return "Heaviest set";
  return "Latest";
}

/** "9 days", "3 weeks", "4 months", "over a year": coarse on purpose. */
export function formatSpan(days: number): string {
  const n = Math.abs(days);
  if (n === 1) return "1 day";
  if (n < 14) return `${n} days`;
  if (n < 60) return `${Math.floor(n / 7)} weeks`;
  if (n < 365) return `${Math.floor(n / 30)} months`;
  return "over a year";
}

export function deadlineLabel(daysLeft: number): string {
  if (daysLeft === 0) return "Due today";
  return daysLeft < 0 ? `${formatSpan(daysLeft)} overdue` : `${formatSpan(daysLeft)} left`;
}

// ── extending a deadline ─────────────────────────────────────

export function addDays(dateOnly: string, days: number): string {
  const d = parseDateOnlyUTC(dateOnly);
  d.setUTCDate(d.getUTCDate() + days);
  return utcDateString(d);
}

/** Calendar months later, stopping at month end (Jan 31 + 1 month = Feb 28). */
export function addMonths(dateOnly: string, months: number): string {
  const d = parseDateOnlyUTC(dateOnly);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const monthLength = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, monthLength));
  return utcDateString(d);
}

// ── grouping and ordering ────────────────────────────────────

export type GoalSection = "attention" | "active" | "achieved";

export function goalName(goal: Pick<Goal, "exerciseName" | "measurementLabel" | "measurementKey">): string {
  return goal.exerciseName ?? goal.measurementLabel ?? goal.measurementKey ?? "";
}

const byName = (a: Goal, b: Goal) => goalName(a).localeCompare(goalName(b));

/**
 * Splits goals into what needs a decision (overdue or due within a week),
 * what is still in progress, and what is done, each in the order to read it.
 */
export function groupGoals(
  goals: Goal[],
  today: string = localDateString(),
): Record<GoalSection, Goal[]> {
  const sections: Record<GoalSection, { goal: Goal; daysLeft: number | null }[]> = {
    attention: [],
    active: [],
    achieved: [],
  };

  for (const goal of goals) {
    const { status, daysLeft } = goalProgress(goal, today);
    const section: GoalSection =
      status === "achieved" ? "achieved" : status === "active" ? "active" : "attention";
    sections[section].push({ goal, daysLeft });
  }

  // Due soonest first, then the overdue ones, most recently missed first.
  const attention = sections.attention
    .sort((a, b) => {
      const aLate = a.daysLeft! < 0;
      const bLate = b.daysLeft! < 0;
      if (aLate !== bLate) return aLate ? 1 : -1;
      return aLate ? b.daysLeft! - a.daysLeft! : a.daysLeft! - b.daysLeft!;
    })
    .map((e) => e.goal);

  // Nearest deadline first; open-ended goals last.
  const active = sections.active
    .sort((a, b) => {
      if (a.daysLeft == null && b.daysLeft == null) return byName(a.goal, b.goal);
      if (a.daysLeft == null) return 1;
      if (b.daysLeft == null) return -1;
      return a.daysLeft - b.daysLeft || byName(a.goal, b.goal);
    })
    .map((e) => e.goal);

  const achieved = sections.achieved.map((e) => e.goal).sort(byName);

  return { attention, active, achieved };
}

export type GoalCard =
  | {
      kind: "exercise";
      key: string;
      exerciseName: string;
      muscleGroup: string | null;
      goals: Goal[];
    }
  | { kind: "measurement"; key: string; goal: Goal };

/**
 * One card per measurement goal, and one per exercise holding all of its
 * goals. Cards keep the order of their first goal.
 */
export function buildGoalCards(goals: Goal[]): GoalCard[] {
  const cards: GoalCard[] = [];
  const byExercise = new Map<string, Extract<GoalCard, { kind: "exercise" }>>();

  for (const goal of goals) {
    if (goal.type === "EXERCISE" && goal.exerciseId) {
      const existing = byExercise.get(goal.exerciseId);
      if (existing) {
        existing.goals.push(goal);
      } else {
        const card = {
          kind: "exercise" as const,
          key: goal.exerciseId,
          exerciseName: goal.exerciseName ?? goal.exerciseId,
          muscleGroup: goal.muscleGroup,
          goals: [goal],
        };
        byExercise.set(goal.exerciseId, card);
        cards.push(card);
      }
    } else if (goal.type === "MEASUREMENT") {
      cards.push({ kind: "measurement", key: goal.id, goal });
    }
  }

  return cards;
}

// ── while logging ────────────────────────────────────────────

export type ExerciseGoalLine = {
  goal: Goal;
  /** 0–100, counting this log's completed sets. */
  pct: number;
  /** True when a completed set in this log reaches the target. */
  reached: boolean;
};

type LoggedSet = { completed: boolean; weight: number | null; reps: number | null };

/**
 * The goal to show under an exercise in the logger: one a set in this log
 * just reached, to acknowledge it, else the unfinished goal closest to done.
 * `chasing` holds the goals already shown as unfinished on this card; only
 * those earn the acknowledgement, so a goal reached on an earlier day stays
 * hidden. The log's completed sets count straight away, before the goals
 * refetch; sets without reps or on a day before the goal began don't count.
 */
export function exerciseGoalLine(
  goals: Goal[],
  exerciseId: string,
  sets: LoggedSet[],
  date: string,
  chasing: readonly string[] = [],
): ExerciseGoalLine | null {
  let reached: ExerciseGoalLine | null = null;
  let closest: ExerciseGoalLine | null = null;

  for (const goal of goals) {
    if (goal.type !== "EXERCISE" || goal.exerciseId !== exerciseId) continue;

    let logBest: number | null = null;
    if (date >= goal.startDate) {
      for (const s of sets) {
        if (!s.completed || !s.reps) continue;
        const value = goal.metric === "REPS" ? s.reps : s.weight;
        if (value != null && value > 0 && (logBest == null || value > logBest)) logBest = value;
      }
    }
    const currentValue =
      logBest == null ? goal.currentValue : Math.max(goal.currentValue ?? 0, logBest);
    const { pct, achieved } = goalProgress({ ...goal, currentValue }, date);

    if (logBest != null && logBest >= goal.targetValue && chasing.includes(goal.id)) {
      reached ??= { goal, pct, reached: true };
    } else if (!achieved && (!closest || pct > closest.pct)) {
      closest = { goal, pct, reached: false };
    }
  }

  return reached ?? closest;
}
