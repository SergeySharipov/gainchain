"use client";

import dynamic from "next/dynamic";
import { useMeasurements } from "@/hooks/use-measurements";
import { Skeleton } from "@/components/ui/skeleton";

const MeasurementChart = dynamic(
  () => import("@/components/measurements/measurement-chart"),
  { ssr: false, loading: () => <Skeleton className="h-[140px] w-full bg-white/[0.05]" /> },
);

type MetricConfig = {
  key: "weight" | "biceps" | "chest" | "waist";
  label: string;
  color: string;
  gradientId: string;
};

const METRICS: MetricConfig[] = [
  { key: "weight", label: "Weight", color: "#00e5ff", gradientId: "grad-weight" },
  { key: "biceps", label: "Biceps", color: "#a78bfa", gradientId: "grad-biceps" },
  { key: "chest", label: "Chest", color: "#f472b6", gradientId: "grad-chest" },
  { key: "waist", label: "Waist", color: "#34d399", gradientId: "grad-waist" },
];

export default function MeasurementsPage() {
  const { data, isLoading } = useMeasurements();

  return (
    <div className="p-4 space-y-5">
      <h1 className="text-xl font-semibold">Body Measurements</h1>

      {METRICS.map((metric) => {
        const points = data?.[metric.key] ?? [];
        const latest = points.at(-1);
        const first = points[0];
        const delta =
          latest && first && latest !== first
            ? +(latest.value - first.value).toFixed(1)
            : null;

        return (
          <div key={metric.key} className="glass rounded-xl p-4 space-y-2">
            <div className="flex items-baseline justify-between">
              <h3 className="font-semibold text-sm">{metric.label}</h3>
              {latest && (
                <div className="flex items-baseline gap-2">
                  <span
                    className="font-mono text-xl font-bold"
                    style={{ color: metric.color }}
                  >
                    {latest.value}
                  </span>
                  <span className="text-xs text-muted-foreground">{latest.unit}</span>
                  {delta !== null && (
                    <span
                      className={`text-xs font-mono ${delta < 0 ? "text-green-400" : delta > 0 ? "text-red-400" : "text-muted-foreground"}`}
                    >
                      {delta > 0 ? "+" : ""}
                      {delta}
                    </span>
                  )}
                </div>
              )}
            </div>

            {isLoading ? (
              <Skeleton className="h-[140px] w-full bg-white/[0.05]" />
            ) : points.length < 2 ? (
              <div className="flex items-center justify-center h-[140px] text-sm text-muted-foreground">
                Not enough data
              </div>
            ) : (
              <MeasurementChart
                data={points}
                color={metric.color}
                gradientId={metric.gradientId}
              />
            )}

            {latest && (
              <div className="text-[10px] text-muted-foreground">
                Last recorded:{" "}
                {new Date(latest.date).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
                {" · "}
                {points.length} entries
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
