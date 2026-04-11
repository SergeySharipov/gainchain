"use client";

import { useMomentum } from "@/hooks/use-streak";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, Minus, Zap } from "lucide-react";

// Index 0=Sun,1=Mon,...,6=Sat. Only Mon/Wed/Fri get a label.
const DAY_LABELS = ["", "M", "", "W", "", "F", ""];
const LABEL_WIDTH = "w-3"; // fixed width for the label column

function YearRow({
  year,
  trainedSet,
}: {
  year: number;
  trainedSet: Set<string>;
}) {
  const startOfYear = new Date(year, 0, 1);
  const startDow = startOfYear.getDay(); // 0=Sun column offset
  const today = new Date();
  const endDate = new Date(year, 11, 31);
  const totalDays =
    Math.floor((endDate.getTime() - startOfYear.getTime()) / 86400000) + 1;
  const cols = Math.ceil((totalDays + startDow) / 7);

  // cells[col * 7 + row]: null = padding, true/false = trained/rest
  const cells: (boolean | null)[] = Array(startDow).fill(null);
  for (let i = 0; i < totalDays; i++) {
    const d = new Date(year, 0, i + 1);
    cells.push(trainedSet.has(d.toISOString().split("T")[0]));
  }

  // Month label col positions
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
      {/* Year label */}
      <div className="text-[10px] font-mono text-muted-foreground mb-1">
        {year}
      </div>

      <div className="flex gap-0.5">
        {/* Month labels sit above the dot columns; label col is blank here */}
        <div className={`${LABEL_WIDTH} shrink-0`} />

        <div className="flex-1 min-w-0">
          {/* Month labels row */}
          <div className="relative h-3 mb-0.5 ml-4 mr-1 flex justify-between">
            {monthLabels.map(({ label }) => (
              <span
                key={label}
                className="text-[8px] text-muted-foreground leading-none"
              >
                {label}
              </span>
            ))}
          </div>

          {/* 7 rows, one per day-of-week */}
          {Array.from({ length: 7 }, (_, row) => (
            <div key={row} className="flex gap-0.5 items-center mb-0.5">
              {/* Inline day label — takes space even when empty to keep alignment */}
              <div
                className={`${LABEL_WIDTH} shrink-0 text-[8px] text-muted-foreground font-mono leading-none flex items-center`}
                style={{ height: 8 }}
              >
                {DAY_LABELS[row]}
              </div>

              {/* Dots for this row across all columns */}
              <div
                className="grid gap-0.5 flex-1"
                style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
              >
                {Array.from({ length: cols }, (_, col) => {
                  const val = cells[col * 7 + row];
                  if (val === null || val === undefined)
                    return <div key={col} className="w-full aspect-square" />;
                  return (
                    <div
                      key={col}
                      className={`w-full aspect-square rounded-[2px] ${
                        val ? "bg-cyan" : "bg-white/[0.06]"
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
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
    <div className="space-y-5">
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
            trained
          </div>
        </div>
        <TrainingHistory gymDayDates={momentum.gymDayDates ?? []} />
      </div>
    </div>
  );
}
