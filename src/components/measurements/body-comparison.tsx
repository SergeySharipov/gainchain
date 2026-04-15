"use client";

import { useMemo, useState } from "react";
import {
  useMeasurements,
  useMeasurementCategories,
} from "@/hooks/use-measurements";
import type { MeasurementsData, MeasurementCategory } from "@/hooks/use-measurements";
import { BodySilhouette } from "./body-silhouette";
import type { SilhouetteMeasurements } from "./body-silhouette";
import { Skeleton } from "@/components/ui/skeleton";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** All unique dates across all measurement categories, sorted ascending. */
function getAllDates(data: MeasurementsData): string[] {
  const dates = new Set<string>();
  for (const points of Object.values(data)) {
    for (const p of points) dates.add(p.date);
  }
  return [...dates].sort();
}

/**
 * For each category, find the most recent measurement at or before `date`.
 * Returns a map of categoryKey → { value, unit }.
 */
function getMeasurementsAtDate(
  data: MeasurementsData,
  date: string,
): SilhouetteMeasurements {
  const result: SilhouetteMeasurements = {};
  for (const [key, points] of Object.entries(data)) {
    const valid = [...points]
      .filter((p) => p.date <= date)
      .sort((a, b) => b.date.localeCompare(a.date));
    if (valid.length > 0) {
      result[key] = { value: valid[0].value, unit: valid[0].unit };
    }
  }
  return result;
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// ─── Date selector ────────────────────────────────────────────────────────────
function DateSelect({
  dates,
  value,
  onChange,
}: {
  dates: string[];
  value: string;
  onChange: (d: string) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full text-[10px] text-center bg-white/[0.05] border border-white/[0.08] rounded-lg px-2 py-1.5 text-muted-foreground appearance-none cursor-pointer hover:bg-white/[0.08] transition-colors focus:outline-none focus:ring-1 focus:ring-white/20"
    >
      {dates.map((d) => (
        <option key={d} value={d} className="bg-[#0d2137] text-foreground">
          {fmtDate(d)}
        </option>
      ))}
    </select>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
const ACCENT = "#a78bfa"; // violet — distinct from category chart colors

export function BodyComparison() {
  const { data: measurements, isLoading: measurementsLoading } =
    useMeasurements();
  const { data: categories, isLoading: categoriesLoading } =
    useMeasurementCategories();

  const isLoading = measurementsLoading || categoriesLoading;

  const dates = useMemo(
    () => (measurements ? getAllDates(measurements) : []),
    [measurements],
  );

  // Default: oldest → newest
  const [beforeDate, setBeforeDate] = useState<string | null>(null);
  const [afterDate, setAfterDate] = useState<string | null>(null);

  const effectiveBefore = beforeDate ?? dates[0] ?? null;
  const effectiveAfter = afterDate ?? dates[dates.length - 1] ?? null;

  const beforeMeasurements = useMemo(
    () =>
      measurements && effectiveBefore
        ? getMeasurementsAtDate(measurements, effectiveBefore)
        : {},
    [measurements, effectiveBefore],
  );

  const afterMeasurements = useMemo(
    () =>
      measurements && effectiveAfter
        ? getMeasurementsAtDate(measurements, effectiveAfter)
        : {},
    [measurements, effectiveAfter],
  );

  if (isLoading) {
    return <Skeleton className="h-56 w-full bg-white/[0.05] rounded-xl" />;
  }

  // Need at least 2 distinct dates to show a meaningful comparison
  if (!measurements || dates.length < 2) return null;

  // Build delta rows: categories that have data in at least one snapshot
  const deltaRows = (categories ?? [])
    .map((cat) => {
      const before = beforeMeasurements[cat.key];
      const after = afterMeasurements[cat.key];
      if (!before && !after) return null;
      const delta =
        before && after
          ? +(after.value - before.value).toFixed(1)
          : null;
      return { cat, before, after, delta };
    })
    .filter(Boolean) as {
    cat: MeasurementCategory;
    before?: { value: number; unit: string };
    after?: { value: number; unit: string };
    delta: number | null;
  }[];

  return (
    <div className="glass rounded-xl p-4 space-y-4">
      <h2 className="text-sm font-semibold">Body Comparison</h2>

      {/* Silhouettes ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4">
        {/* Before */}
        <div className="flex flex-col items-center gap-2">
          <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">
            Before
          </span>
          <BodySilhouette
            key={`before-${effectiveBefore}`}
            measurements={beforeMeasurements}
            variant="ghost"
            color={ACCENT}
          />
          {effectiveBefore && (
            <DateSelect
              dates={dates}
              value={effectiveBefore}
              onChange={(d) => {
                setBeforeDate(d);
                // if user picks a date >= after, reset after to last
                if (effectiveAfter && d >= effectiveAfter) {
                  setAfterDate(dates[dates.length - 1]);
                }
              }}
            />
          )}
        </div>

        {/* After */}
        <div className="flex flex-col items-center gap-2">
          <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">
            After
          </span>
          <BodySilhouette
            key={`after-${effectiveAfter}`}
            measurements={afterMeasurements}
            variant="solid"
            color={ACCENT}
          />
          {effectiveAfter && (
            <DateSelect
              dates={dates}
              value={effectiveAfter}
              onChange={(d) => {
                setAfterDate(d);
                if (effectiveBefore && d <= effectiveBefore) {
                  setBeforeDate(dates[0]);
                }
              }}
            />
          )}
        </div>
      </div>

      {/* Delta table ──────────────────────────────────────────────────────── */}
      {deltaRows.length > 0 && (
        <div className="space-y-2 border-t border-white/[0.06] pt-3">
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 text-[10px] uppercase tracking-wide text-muted-foreground/60 px-0.5">
            <span>Metric</span>
            <span className="text-right">Before</span>
            <span className="text-right">After</span>
            <span className="text-right w-12">Change</span>
          </div>
          {deltaRows.map(({ cat, before, after, delta }) => (
            <div
              key={cat.key}
              className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 items-center text-xs px-0.5"
            >
              <span className="text-muted-foreground truncate">
                {cat.label}
              </span>
              <span className="font-mono text-muted-foreground/70 text-right">
                {before ? `${before.value}${cat.unit}` : "—"}
              </span>
              <span className="font-mono text-right">
                {after ? `${after.value}${cat.unit}` : "—"}
              </span>
              <span
                className={`font-mono font-medium text-right w-12 ${
                  delta === null
                    ? "text-muted-foreground"
                    : delta < 0
                      ? "text-green-400"
                      : delta > 0
                        ? "text-red-400"
                        : "text-muted-foreground"
                }`}
              >
                {delta === null
                  ? "—"
                  : `${delta > 0 ? "+" : ""}${delta}${cat.unit}`}
              </span>
            </div>
          ))}
        </div>
      )}

      <p className="text-[10px] text-muted-foreground/50 text-center leading-tight">
        Shape reflects chest, waist &amp; hip measurements
      </p>
    </div>
  );
}
