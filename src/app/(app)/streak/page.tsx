"use client";

import { useMomentum } from "@/hooks/use-streak";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, Minus, Zap } from "lucide-react";

// SVG-based year grid — scales proportionally via viewBox at any container width
const CELL = 10;
const GAP = 3;
const STEP = CELL + GAP; // 13
const COLS = 54;
const LABEL_X = 24; // space for M/W/F labels on the left
const MONTH_Y = 26; // space for month labels on top
const SVG_W = LABEL_X + COLS * STEP;
const SVG_H = MONTH_Y + 7 * STEP;
const DAY_LABELS: [number, string][] = [
  [1, "M"],
  [3, "W"],
  [5, "F"],
];
const TRAINED_COLOR = "var(--color-cyan, #22d3ee)";
const EMPTY_COLOR = "rgba(255,255,255,0.06)";
const TEXT_COLOR = "var(--muted-foreground)";

function YearRow({
  year,
  trainedSet,
}: {
  year: number;
  trainedSet: Set<string>;
}) {
  const startOfYear = new Date(year, 0, 1);
  const startDow = startOfYear.getDay();
  const endDate = new Date(year, 11, 31);
  const totalDays =
    Math.floor((endDate.getTime() - startOfYear.getTime()) / 86400000) + 1;

  // cells[col * 7 + row]: null = padding, true/false = trained/not
  const cells: (boolean | null)[] = Array(startDow).fill(null);
  for (let i = 0; i < totalDays; i++) {
    const d = new Date(year, 0, i + 1);
    cells.push(trainedSet.has(d.toISOString().split("T")[0]));
  }
  while (cells.length < COLS * 7) cells.push(null);

  // Month label positions
  const monthLabels: { col: number; label: string }[] = [];
  for (let m = 0; m < 12; m++) {
    const firstDay = new Date(year, m, 1);
    if (firstDay > endDate) break;
    const dayIndex = Math.floor(
      (firstDay.getTime() - startOfYear.getTime()) / 86400000,
    );
    const col = Math.floor((dayIndex + startDow) / 7);
    monthLabels.push({
      col,
      label: firstDay.toLocaleString("en-US", { month: "short" }),
    });
  }

  return (
    <div>
      <div className="text-[10px] font-mono flex justify-between">
        {year}
        <span className="text-cyan">
          {cells.filter((v) => v === true).length} days
        </span>
      </div>
      <svg width="100%" viewBox={`0 0 ${SVG_W} ${SVG_H}`} className="block">
        {/* Month labels */}
        {monthLabels.map(({ col, label }) => (
          <text
            key={label}
            x={LABEL_X + col * STEP}
            y={MONTH_Y - 10}
            fill={TEXT_COLOR}
            fontSize="14"
            fontFamily="ui-monospace, monospace"
          >
            {label}
          </text>
        ))}

        {/* Day-of-week labels (M/W/F) */}
        {DAY_LABELS.map(([row, label]) => (
          <text
            key={label}
            x={LABEL_X - 4}
            y={MONTH_Y + row * STEP + CELL - 1}
            fill={TEXT_COLOR}
            fontSize="14"
            fontFamily="ui-monospace, monospace"
            textAnchor="end"
          >
            {label}
          </text>
        ))}

        {/* Dot grid */}
        {Array.from({ length: COLS }, (_, col) =>
          Array.from({ length: 7 }, (_, row) => {
            const val = cells[col * 7 + row];
            if (val === null || val === undefined) return null;
            return (
              <rect
                key={`${col}-${row}`}
                x={LABEL_X + col * STEP}
                y={MONTH_Y + row * STEP}
                width={CELL}
                height={CELL}
                rx={2}
                fill={val ? TRAINED_COLOR : EMPTY_COLOR}
              />
            );
          }),
        )}
      </svg>
    </div>
  );
}

function TrainingHistory({ gymDayDates }: { gymDayDates: string[] }) {
  const trainedSet = new Set(gymDayDates);
  if (gymDayDates.length === 0) {
    return (
      <div className="text-xs text-muted-foreground py-2">
        No sessions yet — start training!
      </div>
    );
  }

  const years = [...new Set(gymDayDates.map((d) => parseInt(d.slice(0, 4))))];
  const minYear = Math.min(...years);
  const currentYear = new Date().getFullYear();

  return (
    <div className="space-y-3">
      {Array.from(
        { length: currentYear - minYear + 1 },
        (_, i) => currentYear - i,
      )
        .filter((year) => years.includes(year))
        .map((year) => (
          <YearRow key={year} year={year} trainedSet={trainedSet} />
        ))}
    </div>
  );
}

export default function MomentumPage() {
  const { data, isLoading } = useMomentum();

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-24 w-full bg-white/[0.05]" />
        <Skeleton className="h-40 w-full bg-white/[0.05]" />
        <Skeleton className="h-20 w-full bg-white/[0.05]" />
      </div>
    );
  }

  const momentum = data ?? {
    sessionsThisMonth: 0,
    sessionsLastMonth: 0,
    avgGapDays: null,
    daysSinceLast: null,
    gymDayDates: [],
  };

  const sessionDiff = momentum.sessionsThisMonth - momentum.sessionsLastMonth;

  const gymDayDates = momentum.gymDayDates ?? [];
  const trainedCount = gymDayDates.length;
  const overdue =
    momentum.avgGapDays !== null &&
    momentum.daysSinceLast !== null &&
    momentum.daysSinceLast > momentum.avgGapDays;

  const now = new Date();
  const monthName = now.toLocaleString("en-US", { month: "long" });

  return (
    <div className="p-4 space-y-6">
      <h1 className="text-xl font-semibold">Momentum</h1>

      {/* Sessions this month + comparison */}
      <div className="glass rounded-xl p-5 space-y-3">
        <div className="text-xs text-muted-foreground">{monthName}</div>
        <div className="flex items-end gap-3">
          <div className="font-mono text-5xl font-bold text-foreground">
            {momentum.sessionsThisMonth}
          </div>
          <div className="pb-1 text-sm text-muted-foreground">sessions</div>
        </div>
        {momentum.sessionsLastMonth > 0 || momentum.sessionsThisMonth > 0 ? (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {sessionDiff > 0 ? (
              <>
                <TrendingUp className="h-3.5 w-3.5 text-green-400" />
                <span className="text-green-400">
                  +{sessionDiff} vs last month
                </span>
              </>
            ) : sessionDiff < 0 ? (
              <>
                <TrendingDown className="h-3.5 w-3.5 text-red-400" />
                <span className="text-red-400">
                  {sessionDiff} vs last month
                </span>
              </>
            ) : (
              <>
                <Minus className="h-3.5 w-3.5" />
                <span>Same as last month</span>
              </>
            )}
          </div>
        ) : null}
      </div>

      {/* Last trained + avg gap + nudge */}
      <div className="glass rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs text-muted-foreground">Last trained</div>
            <div className="font-mono text-2xl font-bold mt-0.5">
              {momentum.daysSinceLast === null
                ? "—"
                : momentum.daysSinceLast === 0
                  ? "Today"
                  : `${momentum.daysSinceLast}d ago`}
            </div>
          </div>
          {momentum.avgGapDays !== null && (
            <div className="text-right">
              <div className="text-xs text-muted-foreground">Avg gap</div>
              <div className="font-mono text-2xl font-bold mt-0.5">
                {momentum.avgGapDays}d
              </div>
            </div>
          )}
        </div>
        {overdue && (
          <div className="flex items-center gap-2 text-xs text-amber-400 border border-amber-400/20 rounded-lg px-3 py-2 bg-amber-400/5">
            <Zap className="h-3.5 w-3.5 shrink-0" />
            <span>
              You usually train every {momentum.avgGapDays} days — time to go!
            </span>
          </div>
        )}
      </div>

      {/* Per-year training history */}
      <div className="glass rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">Training History</h3>
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
            <span className="w-2 h-2 rounded-[2px] bg-white/[0.06] inline-block" />{" "}
            empty
            <span className="w-2 h-2 rounded-[2px] bg-cyan inline-block" />{" "}
            trained ({trainedCount + " days"})
          </div>
        </div>
        <TrainingHistory gymDayDates={momentum.gymDayDates ?? []} />
      </div>
    </div>
  );
}
