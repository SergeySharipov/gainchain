"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { localDateString } from "@/lib/date";
import { cn } from "@/lib/utils";

const CELL = 10;
const GAP = 3;
const STEP = CELL + GAP;
const LABEL_X = 24;
const MONTH_Y = 26;
const SVG_H = MONTH_Y + 7 * STEP;
const DAY_LABELS: [number, string][] = [
  [1, "M"],
  [3, "W"],
  [5, "F"],
];
const TRAINED_COLOR = "var(--color-primary)";
const EMPTY_COLOR = "rgba(255,255,255,0.06)";
const TEXT_COLOR = "var(--muted-foreground)";

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/**
 * Week columns (Sunday-first) covering `from`..`to`, both local dates.
 * Days outside that range are left blank.
 */
function buildGrid(from: Date, to: Date, trained: Set<string>) {
  const start = addDays(from, -from.getDay());
  const fromKey = localDateString(from);
  const toKey = localDateString(to);

  const cells: { key: string; col: number; row: number; trained: boolean }[] = [];
  const monthLabels: { col: number; label: string }[] = [];
  let count = 0;
  let col = 0;

  for (let weekStart = start; localDateString(weekStart) <= toKey; weekStart = addDays(weekStart, 7), col++) {
    for (let row = 0; row < 7; row++) {
      const day = addDays(weekStart, row);
      const key = localDateString(day);
      if (key < fromKey || key > toKey) continue;
      // Label a month on the week that contains its 1st.
      if (day.getDate() === 1) {
        monthLabels.push({ col, label: day.toLocaleString("en-US", { month: "short" }) });
      }
      const isTrained = trained.has(key);
      if (isTrained) count++;
      cells.push({ key, col, row, trained: isTrained });
    }
  }
  return { weeks: col, cells, monthLabels, count };
}

type HeatGrid = ReturnType<typeof buildGrid>;

// A calendar year spans 53 or 54 Sunday-first weeks.
const YEAR_COLUMNS = 54;

/** `columns` fixes the width so grids stacked together share one cell size. */
function Grid({ grid, label, columns = grid.weeks }: { grid: HeatGrid; label: string; columns?: number }) {
  return (
    <svg
      width="100%"
      viewBox={`0 0 ${LABEL_X + columns * STEP} ${SVG_H}`}
      className="block"
      role="img"
      aria-label={label}
    >
      {grid.monthLabels.map(({ col, label: month }) => (
        <text
          key={`${col}-${month}`}
          x={LABEL_X + col * STEP}
          y={MONTH_Y - 10}
          fill={TEXT_COLOR}
          fontSize="14"
          fontFamily="ui-monospace, monospace"
        >
          {month}
        </text>
      ))}
      {DAY_LABELS.map(([row, day]) => (
        <text
          key={day}
          x={LABEL_X - 4}
          y={MONTH_Y + row * STEP + CELL - 1}
          fill={TEXT_COLOR}
          fontSize="14"
          fontFamily="ui-monospace, monospace"
          textAnchor="end"
        >
          {day}
        </text>
      ))}
      {grid.cells.map(({ key, col, row, trained }) => (
        <rect
          key={key}
          x={LABEL_X + col * STEP}
          y={MONTH_Y + row * STEP}
          width={CELL}
          height={CELL}
          rx={2}
          fill={trained ? TRAINED_COLOR : EMPTY_COLOR}
        />
      ))}
    </svg>
  );
}

const gymDays = (n: number) => (n === 1 ? "gym day" : "gym days");

function Count({ n }: { n: number }) {
  return (
    <span className="text-xs text-muted-foreground">
      <span className="tabular-nums text-primary">{n}</span> {gymDays(n)}
    </span>
  );
}

export function TrainingHeatmap({ gymDayDates }: { gymDayDates: string[] }) {
  const [allYears, setAllYears] = useState(false);
  const today = new Date();
  const thisYear = today.getFullYear();
  const trained = new Set(gymDayDates);

  // Rolling 12 months: 53 week columns ending with this week.
  const rolling = buildGrid(addDays(today, -today.getDay() - 52 * 7), today, trained);

  const firstYear = Math.min(thisYear, ...gymDayDates.map((d) => Number(d.slice(0, 4))));
  const years = allYears
    ? Array.from({ length: thisYear - firstYear + 1 }, (_, i) => thisYear - i).map((year) => ({
        year,
        grid: buildGrid(
          new Date(year, 0, 1),
          year === thisYear ? today : new Date(year, 11, 31),
          trained,
        ),
      }))
    : [];

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h3 className="font-semibold text-sm">{allYears ? "All years" : "Last 12 months"}</h3>
        <button
          type="button"
          onClick={() => setAllYears((v) => !v)}
          aria-expanded={allYears}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          {allYears ? "Last 12 months" : "All years"}
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", allYears && "rotate-180")} />
        </button>
      </div>

      {allYears ? (
        <div className="bg-card rounded-xl p-4 space-y-4">
          {years.map(({ year, grid }) => (
            <div key={year} className="space-y-1">
              <div className="flex items-baseline justify-between">
                <span className="tabular-nums text-xs font-semibold">{year}</span>
                <Count n={grid.count} />
              </div>
              <Grid
                grid={grid}
                columns={YEAR_COLUMNS}
                label={`${grid.count} ${gymDays(grid.count)} in ${year}`}
              />
            </div>
          ))}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAllYears(true)}
          className="bg-card rounded-xl p-4 w-full text-left space-y-2"
          aria-label={`${rolling.count} ${gymDays(rolling.count)} in the last 12 months. Show all years`}
        >
          <Count n={rolling.count} />
          <Grid grid={rolling} label={`${rolling.count} ${gymDays(rolling.count)} in the last 12 months`} />
        </button>
      )}
    </div>
  );
}
