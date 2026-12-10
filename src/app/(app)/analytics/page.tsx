"use client";

import {
  useMonthlySummary,
  useMuscleRecency,
  useRecentPRs,
} from "@/hooks/use-analytics";
import { useMomentum } from "@/hooks/use-streak";
import { Skeleton } from "@/components/ui/skeleton";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import { localDateString } from "@/lib/date";
import type { MuscleGroup } from "@/types";
import { Trophy, TrendingUp, TrendingDown, Minus, Zap } from "lucide-react";

// SVG-based year grid
const CELL = 10;
const GAP = 3;
const STEP = CELL + GAP;
const COLS = 54;
const LABEL_X = 24;
const MONTH_Y = 26;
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

function YearRow({ year, trainedSet }: { year: number; trainedSet: Set<string> }) {
  const startOfYear = new Date(year, 0, 1);
  const startDow = startOfYear.getDay();
  const endDate = new Date(year, 11, 31);
  const totalDays =
    Math.floor((endDate.getTime() - startOfYear.getTime()) / 86400000) + 1;

  const cells: (boolean | null)[] = Array(startDow).fill(null);
  for (let i = 0; i < totalDays; i++) {
    const d = new Date(year, 0, i + 1);
    cells.push(trainedSet.has(localDateString(d)));
  }
  while (cells.length < COLS * 7) cells.push(null);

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

function recencyColor(days: number) {
  if (days <= 4) return "text-green-400";
  if (days <= 7) return "text-amber-400";
  return "text-red-400";
}

function recencyDot(days: number) {
  if (days <= 4) return "bg-green-400";
  if (days <= 7) return "bg-amber-400";
  return "bg-red-400";
}

export default function AnalyticsPage() {
  const { data: monthly, isLoading: monthlyLoading } = useMonthlySummary();
  const { data: muscleData, isLoading: muscleLoading } = useMuscleRecency();
  const { data: prs, isLoading: prsLoading } = useRecentPRs();
  const { data: momentum, isLoading: momentumLoading } = useMomentum();

  const now = new Date();
  const monthName = now.toLocaleString("en-US", { month: "long" });
  // Month-to-date comparison window, matching the API: day 1 through today's
  // day-of-month in both months (clamped to last month's length).
  const day = now.getDate();
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthDay = Math.min(
    day,
    new Date(now.getFullYear(), now.getMonth(), 0).getDate(),
  );
  const shortMonth = (d: Date) => d.toLocaleString("en-US", { month: "short" });
  const thisRangeLabel = `${shortMonth(now)} 1–${day}`;
  const lastRangeLabel = `${shortMonth(lastMonthStart)} 1–${lastMonthDay}`;

  const sessionsThisMonth = momentum?.sessionsThisMonth ?? 0;
  const sessionsLastMonth = momentum?.sessionsLastMonth ?? 0;
  const sessionDiff = sessionsThisMonth - sessionsLastMonth;
  const overdue =
    momentum?.typicalGapDays != null &&
    momentum?.daysSinceLast != null &&
    momentum.daysSinceLast > momentum.typicalGapDays;

  const gymDayDates = momentum?.gymDayDates ?? [];
  const trainedCount = gymDayDates.length;
  const years = trainedCount > 0
    ? [...new Set(gymDayDates.map((d) => parseInt(d.slice(0, 4))))]
    : [];
  const minYear = years.length > 0 ? Math.min(...years) : now.getFullYear();
  const currentYear = now.getFullYear();
  const trainedSet = new Set(gymDayDates);

  return (
    <div className="p-4 space-y-6 pb-24">
      <h1 className="text-xl font-semibold">Analytics</h1>

      {/* Sessions this month + momentum */}
      {momentumLoading ? (
        <Skeleton className="h-28 w-full bg-white/[0.05]" />
      ) : (
        <div className="glass rounded-xl p-5 space-y-3">
          <div className="text-xs text-muted-foreground">{monthName}</div>
          <div className="flex items-end justify-between gap-4">
            <div className="flex items-end gap-3">
              <div className="font-mono text-5xl font-bold">{sessionsThisMonth}</div>
              <div className="pb-1 text-sm text-muted-foreground">sessions</div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs text-muted-foreground">Last trained</div>
              <div className="font-mono text-2xl font-bold mt-0.5">
                {momentum?.daysSinceLast == null
                  ? "—"
                  : momentum.daysSinceLast === 0
                    ? "Today"
                    : `${momentum.daysSinceLast}d ago`}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between">
            {sessionsLastMonth > 0 || sessionsThisMonth > 0 ? (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                {sessionDiff > 0 ? (
                  <>
                    <TrendingUp className="h-3.5 w-3.5 text-green-400" />
                    <span className="text-green-400">+{sessionDiff} vs {lastRangeLabel}</span>
                  </>
                ) : sessionDiff < 0 ? (
                  <>
                    <TrendingDown className="h-3.5 w-3.5 text-red-400" />
                    <span className="text-red-400">{sessionDiff} vs {lastRangeLabel}</span>
                  </>
                ) : (
                  <>
                    <Minus className="h-3.5 w-3.5" />
                    <span>Same as {lastRangeLabel}</span>
                  </>
                )}
              </div>
            ) : (
              <span />
            )}
            {momentum?.typicalGapDays != null && (
              <div className="text-xs text-muted-foreground">
                usual gap{" "}
                <span className="font-mono text-foreground">{momentum.typicalGapDays}d</span>
              </div>
            )}
          </div>
          {overdue && (
            <div className="flex items-center gap-2 text-xs text-amber-400 border border-amber-400/20 rounded-lg px-3 py-2 bg-amber-400/5">
              <Zap className="h-3.5 w-3.5 shrink-0" />
              <span>
                You usually train every {momentum?.typicalGapDays} days — time to go!
              </span>
            </div>
          )}
        </div>
      )}

      {/* Monthly comparison — Sets & Volume */}
      <div className="space-y-2">
        <h3 className="font-semibold text-sm">
          {thisRangeLabel} vs {lastRangeLabel}
        </h3>
        {monthlyLoading ? (
          <Skeleton className="h-20 w-full bg-white/[0.05]" />
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {[
              {
                label: "Sets",
                cur: monthly?.thisMonth.sets ?? 0,
                prev: monthly?.lastMonth.sets ?? 0,
              },
              {
                label: "Volume (lb)",
                cur: monthly?.thisMonth.volume ?? 0,
                prev: monthly?.lastMonth.volume ?? 0,
              },
            ].map(({ label, cur, prev }) => {
              const diff = cur - prev;
              const pct = prev > 0 ? Math.round(Math.abs(diff / prev) * 100) : 0;
              return (
                <div key={label} className="glass rounded-xl p-3 space-y-1">
                  <div className="text-xs text-muted-foreground">{label}</div>
                  <div className="font-mono text-lg font-bold">
                    {cur.toLocaleString()}
                  </div>
                  {diff === 0 || prev === 0 ? (
                    <Minus className="h-3 w-3 text-muted-foreground" />
                  ) : diff > 0 ? (
                    <span className="text-green-400 text-xs flex items-center gap-0.5">
                      <TrendingUp className="h-3 w-3" />+{pct}%
                    </span>
                  ) : (
                    <span className="text-red-400 text-xs flex items-center gap-0.5">
                      <TrendingDown className="h-3 w-3" />-{pct}%
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Muscle Status */}
      <div className="space-y-2">
        <h3 className="font-semibold text-sm">Muscle Status</h3>
        {muscleLoading ? (
          <Skeleton className="h-32 w-full bg-white/[0.05]" />
        ) : muscleData?.length === 0 ? (
          <div className="glass rounded-xl p-4 text-xs text-muted-foreground">
            No sessions yet.
          </div>
        ) : (
          <div className="glass rounded-xl divide-y divide-white/[0.05]">
            {muscleData?.map((item) => {
              const config = MUSCLE_GROUP_CONFIG[item.muscleGroup as MuscleGroup];
              return (
                <div
                  key={item.muscleGroup}
                  className="flex items-center justify-between px-4 py-3"
                >
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${recencyDot(item.daysSince)}`} />
                    <span className="text-sm">{config?.label ?? item.muscleGroup}</span>
                  </div>
                  <span className={`font-mono text-sm ${recencyColor(item.daysSince)}`}>
                    {item.daysSince === 0 ? "today" : `${item.daysSince}d ago`}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent PRs */}
      <div className="space-y-2">
        <h3 className="font-semibold text-sm">Recent PRs</h3>
        {prsLoading ? (
          <Skeleton className="h-24 w-full bg-white/[0.05]" />
        ) : prs?.length === 0 ? (
          <div className="glass rounded-xl p-4 text-xs text-muted-foreground">
            No PRs yet — beat a previous best to see one here.
          </div>
        ) : (
          <div className="glass rounded-xl divide-y divide-white/[0.05]">
            {prs?.map((pr, i) => (
              <div key={i} className="flex items-center justify-between px-4 py-3.5">
                <div className="flex items-center gap-2 min-w-0">
                  <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-sm truncate">{pr.exerciseName}</div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(pr.date).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0 ml-3">
                  <div className="font-mono text-sm font-semibold">
                    {pr.weight}
                    <span className="ml-1 text-xs text-muted-foreground">lb</span>
                  </div>
                  <div className="text-xs text-green-400 font-medium">
                    +{Math.round((pr.weight - pr.previousWeight) * 100) / 100} lb
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Training History */}
      <div className="space-y-2">
        <h3 className="font-semibold text-sm">Training History</h3>
        {momentumLoading ? (
          <Skeleton className="h-40 w-full bg-white/[0.05]" />
        ) : (
          <div className="glass rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-end gap-2 text-[10px] text-muted-foreground">
              <span className="w-2 h-2 rounded-[2px] bg-white/[0.06] inline-block" /> empty
              <span className="w-2 h-2 rounded-[2px] bg-cyan inline-block" /> trained ({trainedCount} days)
            </div>
            {trainedCount === 0 ? (
              <div className="text-xs text-muted-foreground py-2">
                No sessions yet — start training!
              </div>
            ) : (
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
            )}
          </div>
        )}
      </div>
    </div>
  );
}
