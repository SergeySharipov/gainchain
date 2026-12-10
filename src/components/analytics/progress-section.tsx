"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ExerciseStatsSheet } from "@/components/workout/exercise-stats-sheet";
import {
  useMuscleRecency,
  useProgress,
  type ExerciseStatsPeriod,
  type LiftTrend,
  type ProgressPeriod,
  type ProgressTotals,
} from "@/hooks/use-analytics";
import { useProfile } from "@/hooks/use-profile";
import { formatDateOnly } from "@/lib/date";
import { isWeeklyTarget } from "@/lib/habit";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import type { MuscleGroup } from "@/types";
import { cn } from "@/lib/utils";

// Main groups that always get a row, so skipping one stands out.
const CORE_MUSCLE_GROUPS: MuscleGroup[] = ["CHEST", "BACK", "LEGS", "SHOULDERS", "BICEPS", "TRICEPS"];

const PERIODS: { value: ProgressPeriod; label: string; stats: ExerciseStatsPeriod }[] = [
  { value: "1m", label: "1M", stats: "30days" },
  { value: "3m", label: "3M", stats: "3months" },
  { value: "6m", label: "6M", stats: "6months" },
  { value: "1y", label: "1Y", stats: "year" },
];

function trendClass(diff: number) {
  if (diff > 0) return "text-green-400";
  if (diff < 0) return "text-red-400";
  return "text-muted-foreground";
}

function signed(value: number) {
  return `${value > 0 ? "+" : ""}${value}`;
}

/** `diff` is the change vs the previous period, or null when there is nothing to compare with. */
function Tile({ label, value, diff }: { label: string; value: string; diff: number | null }) {
  return (
    <div className="glass rounded-xl p-3 space-y-1">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-mono text-lg font-bold">{value}</div>
      <div className={cn("text-xs", diff == null ? "text-muted-foreground" : trendClass(diff))}>
        {diff == null ? (
          "—"
        ) : diff === 0 ? (
          "no change"
        ) : (
          <>
            <span className="font-mono">{signed(diff)}</span> vs before
          </>
        )}
      </div>
    </div>
  );
}

/** Weeks with at least `goal` workouts. */
function weeksAtGoal(weeklyGymDays: number[], goal: number) {
  return weeklyGymDays.filter((count) => count >= goal).length;
}

function Totals({
  current,
  previous,
  weeks,
  weeklyGymDays,
  previousWeeklyGymDays,
  goal,
}: {
  current: ProgressTotals;
  previous: ProgressTotals;
  weeks: number;
  weeklyGymDays: number[];
  // Missing from a response cached before the API returned it.
  previousWeeklyGymDays: number[] | undefined;
  goal: number | null;
}) {
  const hasPrevious = previous.gymDays > 0;
  const workoutDiff = current.gymDays - previous.gymDays;
  const prDiff = current.prs - previous.prs;
  const goalWeeks = goal == null ? 0 : weeksAtGoal(weeklyGymDays, goal);
  const goalDiff =
    goal == null || !previousWeeklyGymDays
      ? null
      : goalWeeks - weeksAtGoal(previousWeeklyGymDays, goal);

  return (
    <div className="space-y-1.5">
      <div className={cn("grid gap-2", goal == null ? "grid-cols-2" : "grid-cols-3")}>
        <Tile
          label="Workouts"
          value={String(current.gymDays)}
          diff={hasPrevious ? workoutDiff : null}
        />
        <Tile
          label="PRs"
          value={String(current.prs)}
          diff={hasPrevious ? prDiff : null}
        />
        {goal != null && (
          <Tile
            label="Goal weeks"
            value={`${goalWeeks}/${weeks}`}
            diff={hasPrevious ? goalDiff : null}
          />
        )}
      </div>
      <div className="text-[10px] text-muted-foreground text-right">
        Last {weeks} weeks vs the {weeks} before
      </div>
    </div>
  );
}

function Sparkline({ points, diff }: { points: LiftTrend["points"]; diff: number }) {
  const values = points.map((p) => p.oneRepMax);
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const width = 64;
  const height = 24;
  const coords = values
    .map((v, i) => {
      const x = values.length === 1 ? width / 2 : (i / (values.length - 1)) * width;
      const y = height - 2 - ((v - min) / range) * (height - 4);
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={cn("h-6 w-16 shrink-0", trendClass(diff))}
      aria-hidden
    >
      <polyline
        points={coords}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function shortDate(dateKey: string): string {
  const sameYear = dateKey.slice(0, 4) === String(new Date().getFullYear());
  return formatDateOnly(dateKey, {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

function recencyClass(days: number) {
  if (days <= 4) return "text-green-400";
  if (days <= 7) return "text-amber-400";
  return "text-red-400";
}

/**
 * One row per muscle: sets this period (bar) and when it was last trained.
 * Main groups always show, so a skipped one stands out at zero; other groups
 * show only when trained this period.
 */
function MuscleBalance({
  muscleSets,
  recency,
}: {
  muscleSets: { muscleGroup: string; sets: number }[];
  recency: { muscleGroup: string; daysSince: number }[];
}) {
  const setsBy = new Map(muscleSets.map((m) => [m.muscleGroup, m.sets]));
  const daysBy = new Map(recency.map((r) => [r.muscleGroup, r.daysSince]));
  const groups = [...new Set<string>([...CORE_MUSCLE_GROUPS, ...setsBy.keys()])];
  const rows = groups
    .map((group) => ({ group, sets: setsBy.get(group) ?? 0, daysSince: daysBy.get(group) ?? null }))
    .sort(
      (a, b) =>
        b.sets - a.sets ||
        (a.daysSince ?? Infinity) - (b.daysSince ?? Infinity),
    );
  const max = Math.max(1, ...rows.map((r) => r.sets));

  return (
    <div className="glass rounded-xl p-4 space-y-2.5">
      {rows.map(({ group, sets, daysSince }) => {
        const config = MUSCLE_GROUP_CONFIG[group as MuscleGroup];
        return (
          <div key={group} className="flex items-center gap-3 text-xs">
            <span className="w-20 shrink-0 truncate">{config?.label ?? group}</span>
            <div className="flex-1 h-2 rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className={cn("h-full rounded-full", config?.bgColor ?? "bg-cyan")}
                style={{ width: `${(sets / max) * 100}%` }}
              />
            </div>
            <span
              className={cn(
                "w-8 shrink-0 text-right font-mono",
                sets === 0 ? "text-amber-400" : "text-muted-foreground",
              )}
            >
              {sets}
            </span>
            <span
              className={cn(
                "w-14 shrink-0 text-right font-mono",
                daysSince == null ? "text-muted-foreground" : recencyClass(daysSince),
              )}
            >
              {daysSince == null ? "never" : daysSince === 0 ? "today" : `${daysSince}d ago`}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function StrengthTrends({
  lifts,
  onSelect,
  onShowLonger,
}: {
  lifts: LiftTrend[];
  onSelect: (lift: LiftTrend) => void;
  /** Offered when no lift has a trend yet and a longer period exists. */
  onShowLonger?: () => void;
}) {
  if (lifts.length === 0) {
    return (
      <div className="glass rounded-xl p-4 space-y-2 text-xs text-muted-foreground">
        <p>No weighted lift in this period has an earlier session to compare with yet.</p>
        {onShowLonger && (
          <button
            type="button"
            onClick={onShowLonger}
            className="text-cyan font-medium hover:underline"
          >
            Show the last year
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="glass rounded-xl divide-y divide-white/[0.05]">
      {lifts.map((lift) => {
        const start = Math.round(lift.start.oneRepMax);
        const end = Math.round(lift.end.oneRepMax);
        const diff = end - start;
        const pct = start > 0 ? Math.round((diff / start) * 100) : 0;
        // One day in the period means it's compared with the last time before it.
        const context =
          lift.daysInPeriod >= 2
            ? `${lift.daysInPeriod} sessions`
            : `vs ${shortDate(lift.start.date)}`;
        return (
          <button
            key={lift.exerciseId}
            type="button"
            onClick={() => onSelect(lift)}
            className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/[0.03] transition-colors"
            aria-label={`${lift.exerciseName}: estimated 1RM ${start} to ${end} lb, ${context}. Open stats`}
          >
            <div className="min-w-0 flex-1">
              <div className="text-sm truncate">{lift.exerciseName}</div>
              <div className="text-xs text-muted-foreground">
                {context} · {start} → {end} lb
              </div>
            </div>
            <Sparkline points={lift.points} diff={diff} />
            <div className={cn("text-right shrink-0 w-14 font-mono", trendClass(diff))}>
              <div className="text-sm font-semibold">{signed(diff)}</div>
              <div className="text-[10px]">{signed(pct)}%</div>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          </button>
        );
      })}
    </div>
  );
}

export function ProgressSection() {
  const [period, setPeriod] = useState<ProgressPeriod>("3m");
  const [selected, setSelected] = useState<LiftTrend | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const { data, isLoading, isPlaceholderData } = useProgress(period);
  const { data: recency } = useMuscleRecency();
  const { data: profile } = useProfile();
  const savedGoal = profile?.settings?.weeklyTarget;
  const weeklyGoal = isWeeklyTarget(savedGoal) ? savedGoal : null;
  // A "vs last time" trend reaches before the period, so show its whole history.
  const sheetPeriod: ExerciseStatsPeriod =
    selected && selected.daysInPeriod < 2
      ? "all"
      : PERIODS.find((p) => p.value === period)!.stats;

  const empty = data && data.current.gymDays === 0 && data.previous.gymDays === 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">Progress</h3>
        <div
          role="radiogroup"
          aria-label="Progress period"
          className="flex rounded-lg bg-white/[0.06] p-0.5"
        >
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              role="radio"
              aria-checked={p.value === period}
              onClick={() => setPeriod(p.value)}
              className={cn(
                "min-w-11 rounded-md px-2.5 py-1.5 text-xs font-mono font-semibold transition-colors",
                p.value === period
                  ? "bg-cyan text-navy"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading || !data ? (
        <div className="space-y-2">
          <Skeleton className="h-44 w-full bg-white/[0.05]" />
          <Skeleton className="h-28 w-full bg-white/[0.05]" />
        </div>
      ) : empty ? (
        <div className="glass rounded-xl p-4 text-xs text-muted-foreground">
          No workouts in the last {data.weeks * 2} weeks.
        </div>
      ) : (
        <div className={cn("space-y-3 transition-opacity", isPlaceholderData && "opacity-60")}>
          <Totals
            current={data.current}
            previous={data.previous}
            weeks={data.weeks}
            weeklyGymDays={data.weeklyGymDays}
            previousWeeklyGymDays={data.previousWeeklyGymDays}
            goal={weeklyGoal}
          />

          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <h4 className="text-sm font-semibold">Strength trends</h4>
              <span className="text-[10px] text-muted-foreground">est. 1-rep max, lb</span>
            </div>
            <StrengthTrends
              lifts={data.lifts}
              onSelect={(lift) => {
                setSelected(lift);
                setSheetOpen(true);
              }}
              onShowLonger={period === "1y" ? undefined : () => setPeriod("1y")}
            />
          </div>

          {(data.muscleSets.length > 0 || (recency?.length ?? 0) > 0) && (
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <h4 className="text-sm font-semibold">Muscles</h4>
                <span className="text-[10px] text-muted-foreground">sets this period · last trained</span>
              </div>
              <MuscleBalance muscleSets={data.muscleSets} recency={recency ?? []} />
            </div>
          )}
        </div>
      )}

      {selected && (
        <ExerciseStatsSheet
          key={`${selected.exerciseId}-${sheetPeriod}`}
          exerciseId={selected.exerciseId}
          exerciseName={selected.exerciseName}
          initialPeriod={sheetPeriod}
          open={sheetOpen}
          onOpenChange={setSheetOpen}
        />
      )}
    </div>
  );
}
