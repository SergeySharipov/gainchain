"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ExerciseStatsSheet } from "@/components/workout/exercise-stats-sheet";
import {
  useProgress,
  type ExerciseStatsPeriod,
  type LiftTrend,
  type ProgressPeriod,
  type ProgressTotals,
} from "@/hooks/use-analytics";
import { STREAK } from "@/constants";
import { formatDateOnly } from "@/lib/date";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import type { MuscleGroup } from "@/types";
import { cn } from "@/lib/utils";

// Main groups worth flagging when a period skips them entirely.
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

function percentChange(cur: number, prev: number): string | null {
  if (prev === 0) return null;
  return `${signed(Math.round(((cur - prev) / prev) * 100))}%`;
}

function Tile({
  label,
  value,
  delta,
  diff,
}: {
  label: string;
  value: string;
  delta: string | null;
  diff: number;
}) {
  return (
    <div className="glass rounded-xl p-3 space-y-1">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-mono text-lg font-bold">{value}</div>
      <div className={cn("text-xs font-mono", delta ? trendClass(diff) : "text-muted-foreground")}>
        {delta ?? "—"}
      </div>
    </div>
  );
}

function Totals({
  current,
  previous,
  weeks,
}: {
  current: ProgressTotals;
  previous: ProgressTotals;
  weeks: number;
}) {
  const perWeek = (t: ProgressTotals) => Math.round((t.gymDays / weeks) * 10) / 10;
  const weekDiff = Math.round((perWeek(current) - perWeek(previous)) * 10) / 10;
  const hasPrevious = previous.gymDays > 0;

  return (
    <div className="grid grid-cols-2 gap-2">
      <Tile
        label="Sessions / week"
        value={perWeek(current).toFixed(1)}
        delta={hasPrevious ? signed(weekDiff) : null}
        diff={weekDiff}
      />
      <Tile
        label="PRs"
        value={String(current.prs)}
        delta={hasPrevious ? signed(current.prs - previous.prs) : null}
        diff={current.prs - previous.prs}
      />
      <Tile
        label="Sets"
        value={current.sets.toLocaleString()}
        delta={percentChange(current.sets, previous.sets)}
        diff={current.sets - previous.sets}
      />
      <Tile
        label="Volume (lb)"
        value={current.volume.toLocaleString()}
        delta={percentChange(current.volume, previous.volume)}
        diff={current.volume - previous.volume}
      />
    </div>
  );
}

function WeeklyBars({ counts, start }: { counts: number[]; start: string }) {
  const goal = STREAK.WEEKLY_GOAL;
  const max = Math.max(goal + 1, ...counts);
  const width = 300;
  const height = 64;
  const slot = width / counts.length;
  const gap = Math.min(4, slot * 0.25);
  const goalY = height - (goal / max) * height;
  const weeksAtGoal = counts.filter((c) => c >= goal).length;

  return (
    <div className="glass rounded-xl p-3 space-y-2">
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-muted-foreground">Sessions per week</span>
        <span className="text-muted-foreground">
          <span className="font-mono text-foreground">{weeksAtGoal}</span>/{counts.length} weeks
          at {goal}+
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="block w-full h-16"
        role="img"
        aria-label={`Sessions per week over the last ${counts.length} weeks: ${weeksAtGoal} weeks met the goal of ${goal}`}
      >
        {counts.map((count, i) => {
          const barHeight = (count / max) * height;
          return (
            <rect
              key={i}
              x={i * slot + gap / 2}
              y={height - barHeight}
              width={slot - gap}
              height={barHeight}
              rx={Math.min(2, (slot - gap) / 2)}
              fill="var(--color-cyan)"
              fillOpacity={count >= goal ? 1 : 0.35}
            />
          );
        })}
        <line
          x1={0}
          x2={width}
          y1={goalY}
          y2={goalY}
          stroke="var(--muted-foreground)"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
        <span>{formatDateOnly(start, { month: "short", day: "numeric" })}</span>
        <span>this week</span>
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

function MuscleFocus({ muscleSets }: { muscleSets: { muscleGroup: string; sets: number }[] }) {
  const total = muscleSets.reduce((sum, m) => sum + m.sets, 0);
  const max = Math.max(...muscleSets.map((m) => m.sets));
  const trained = new Set(muscleSets.map((m) => m.muscleGroup));
  const missing = CORE_MUSCLE_GROUPS.filter((g) => !trained.has(g));

  return (
    <div className="glass rounded-xl p-4 space-y-2.5">
      {muscleSets.map(({ muscleGroup, sets }) => {
        const config = MUSCLE_GROUP_CONFIG[muscleGroup as MuscleGroup];
        return (
          <div key={muscleGroup} className="flex items-center gap-3 text-xs">
            <span className="w-20 shrink-0 truncate">{config?.label ?? muscleGroup}</span>
            <div className="flex-1 h-2 rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className={cn("h-full rounded-full", config?.bgColor ?? "bg-cyan")}
                style={{ width: `${(sets / max) * 100}%` }}
              />
            </div>
            <span className="w-16 shrink-0 text-right font-mono text-muted-foreground">
              {sets} · {Math.round((sets / total) * 100)}%
            </span>
          </div>
        );
      })}
      {missing.length > 0 && (
        <div className="pt-1 text-xs text-amber-400">
          Not trained: {missing.map((g) => MUSCLE_GROUP_CONFIG[g].label).join(", ")}
        </div>
      )}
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
          <div className="space-y-1.5">
            <Totals current={data.current} previous={data.previous} weeks={data.weeks} />
            <div className="text-[10px] text-muted-foreground text-right">
              Last {data.weeks} weeks vs the {data.weeks} before
            </div>
          </div>

          <WeeklyBars counts={data.weeklyGymDays} start={data.start} />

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

          {data.muscleSets.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <h4 className="text-sm font-semibold">Muscle focus</h4>
                <span className="text-[10px] text-muted-foreground">sets this period</span>
              </div>
              <MuscleFocus muscleSets={data.muscleSets} />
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
