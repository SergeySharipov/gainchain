"use client";

import { localDateString } from "@/lib/date";

// Rolling 12 months: 53 week columns (Sunday-first) ending with this week.
const WEEKS = 53;
const CELL = 10;
const GAP = 3;
const STEP = CELL + GAP;
const LABEL_X = 24;
const MONTH_Y = 26;
const SVG_W = LABEL_X + WEEKS * STEP;
const SVG_H = MONTH_Y + 7 * STEP;
const DAY_LABELS: [number, string][] = [
  [1, "M"],
  [3, "W"],
  [5, "F"],
];
const TRAINED_COLOR = "var(--color-cyan, #22d3ee)";
const EMPTY_COLOR = "rgba(255,255,255,0.06)";
const TEXT_COLOR = "var(--muted-foreground)";

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function TrainingHeatmap({ gymDayDates }: { gymDayDates: string[] }) {
  const today = new Date();
  const todayKey = localDateString(today);
  const start = addDays(today, -today.getDay() - (WEEKS - 1) * 7);
  const trained = new Set(gymDayDates);

  const cells: { key: string; col: number; row: number; trained: boolean }[] = [];
  const monthLabels: { col: number; label: string }[] = [];
  let trainedCount = 0;

  for (let col = 0; col < WEEKS; col++) {
    const weekStart = addDays(start, col * 7);
    // Label a month on the week that contains its 1st.
    if (weekStart.getDate() <= 7) {
      monthLabels.push({ col, label: weekStart.toLocaleString("en-US", { month: "short" }) });
    }
    for (let row = 0; row < 7; row++) {
      const key = localDateString(addDays(weekStart, row));
      if (key > todayKey) break;
      const isTrained = trained.has(key);
      if (isTrained) trainedCount++;
      cells.push({ key, col, row, trained: isTrained });
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h3 className="font-semibold text-sm">Last 12 months</h3>
        <span className="text-xs text-muted-foreground">
          <span className="font-mono text-cyan">{trainedCount}</span> gym days
        </span>
      </div>
      <div className="glass rounded-xl p-4">
        <svg
          width="100%"
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="block"
          role="img"
          aria-label={`${trainedCount} gym days in the last 12 months`}
        >
          {monthLabels.map(({ col, label }) => (
            <text
              key={`${col}-${label}`}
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
          {cells.map(({ key, col, row, trained: isTrained }) => (
            <rect
              key={key}
              x={LABEL_X + col * STEP}
              y={MONTH_Y + row * STEP}
              width={CELL}
              height={CELL}
              rx={2}
              fill={isTrained ? TRAINED_COLOR : EMPTY_COLOR}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}
