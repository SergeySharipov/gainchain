"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useExerciseStats,
  type ExerciseStatsPeriod,
  type ExerciseStatsChartPoint,
} from "@/hooks/use-analytics";
import { formatDateOnly } from "@/lib/date";

const ExerciseStatsChart = dynamic(() => import("./exercise-stats-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-[180px] w-full bg-white/[0.05]" />,
});

type Metric = {
  key: keyof ExerciseStatsChartPoint;
  label: string;
  unit?: string;
  color: string;
  gradientId: string;
};

const METRICS: Metric[] = [
  { key: "oneRepMax", label: "Estimated one rep max", unit: "lb", color: "#22c55e", gradientId: "grad-orm" },
  { key: "volume", label: "Workout volume", unit: "lb", color: "#00e5ff", gradientId: "grad-vol" },
  { key: "maxWeight", label: "Max weight", unit: "lb", color: "#a78bfa", gradientId: "grad-mw" },
  { key: "maxReps", label: "Max reps", color: "#f472b6", gradientId: "grad-mr" },
  { key: "totalSets", label: "Total sets", color: "#fb923c", gradientId: "grad-ts" },
  { key: "totalReps", label: "Total reps", color: "#facc15", gradientId: "grad-tr" },
];

const PERIODS: { value: ExerciseStatsPeriod; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "year", label: "Year" },
  { value: "6months", label: "6 months" },
  { value: "3months", label: "3 months" },
  { value: "30days", label: "30 days" },
];

function formatDate(dateStr: string): string {
  if (!dateStr) return "—";
  return formatDateOnly(dateStr, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

type Props = {
  exerciseId: string;
  exerciseName: string;
  initialPeriod?: ExerciseStatsPeriod;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ExerciseStatsSheet({
  exerciseId,
  exerciseName,
  initialPeriod = "year",
  open,
  onOpenChange,
}: Props) {
  const [period, setPeriod] = useState<ExerciseStatsPeriod>(initialPeriod);
  const [metricIndex, setMetricIndex] = useState(0);
  const metric = METRICS[metricIndex];

  const { data, isLoading } = useExerciseStats(open ? exerciseId : null, period);

  const summary = data?.summary;
  const chartData = data?.chartData ?? [];
  const hasData = chartData.length >= 1;

  const summaryCards = [
    {
      label: "Estimated one rep max",
      value: summary?.maxOneRepMax.value ? `${summary.maxOneRepMax.value}` : "—",
      unit: "lb",
      date: summary?.maxOneRepMax.date ? formatDate(summary.maxOneRepMax.date) : "",
    },
    {
      label: "Max workout volume",
      value: summary?.maxVolume.value ? `${summary.maxVolume.value.toLocaleString()}` : "—",
      unit: "lb",
      date: summary?.maxVolume.date ? formatDate(summary.maxVolume.date) : "",
    },
    {
      label: "Max weight",
      value: summary?.maxWeight.value ? `${summary.maxWeight.value}` : "—",
      unit: "lb",
      date: summary?.maxWeight.date ? formatDate(summary.maxWeight.date) : "",
    },
    {
      label: "Max reps",
      value: summary?.maxReps.value ? `${summary.maxReps.value}` : "—",
      unit: "",
      date: summary?.maxReps.date ? formatDate(summary.maxReps.date) : "",
    },
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto pb-8">
        <SheetHeader className="pb-0">
          <SheetTitle>{exerciseName}</SheetTitle>
        </SheetHeader>

        {/* Period selector */}
        <div className="px-4">
          <DropdownMenu>
            <DropdownMenuTrigger className="w-full flex items-center justify-center gap-1 text-sm font-medium bg-white/[0.06] rounded-lg py-1.5 hover:bg-white/[0.1]">
              {PERIODS.find((p) => p.value === period)?.label}
              <svg className="h-4 w-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center">
              {PERIODS.map((p) => (
                <DropdownMenuItem
                  key={p.value}
                  onClick={() => setPeriod(p.value)}
                  className={p.value === period ? "font-semibold" : ""}
                >
                  {p.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Metric selector + chart */}
        <div className="px-4 space-y-3">
          <div className="glass rounded-xl p-3 space-y-3">
            <div className="flex items-center justify-between">
              <DropdownMenu>
                <DropdownMenuTrigger className="flex items-center gap-1 text-sm font-medium hover:opacity-80">
                  {metric.label}
                  <svg className="h-4 w-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {METRICS.map((m, i) => (
                    <DropdownMenuItem
                      key={m.key}
                      onClick={() => setMetricIndex(i)}
                      className={i === metricIndex ? "font-semibold" : ""}
                    >
                      {m.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {isLoading ? (
              <Skeleton className="h-[180px] w-full bg-white/[0.05]" />
            ) : !hasData ? (
              <div className="flex items-center justify-center h-[180px] text-sm text-muted-foreground">
                No data for this period
              </div>
            ) : (
              <ExerciseStatsChart
                data={chartData}
                metricKey={metric.key}
                color={metric.color}
                gradientId={metric.gradientId}
              />
            )}
          </div>

          {/* Summary stat cards */}
          <div className="grid grid-cols-2 gap-2">
            {isLoading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-[80px] bg-white/[0.05] rounded-xl" />
                ))
              : summaryCards.map((card) => (
                  <div key={card.label} className="glass rounded-xl p-3 space-y-1">
                    <div className="text-[10px] uppercase tracking-wide text-muted-foreground leading-tight">
                      {card.label}
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="font-mono text-lg font-bold text-green-400">{card.value}</span>
                      {card.unit && (
                        <span className="text-xs text-muted-foreground">{card.unit}</span>
                      )}
                    </div>
                    {card.date && (
                      <div className="text-[10px] text-muted-foreground">{card.date}</div>
                    )}
                  </div>
                ))}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
