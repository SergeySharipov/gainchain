"use client";

import { Zap } from "lucide-react";
import { ProgressSection } from "@/components/analytics/progress-section";
import { TrainingHeatmap } from "@/components/analytics/training-heatmap";
import { Skeleton } from "@/components/ui/skeleton";
import { useMomentum } from "@/hooks/use-streak";

function daysAgoLabel(days: number | null | undefined) {
  if (days == null) return "—";
  if (days === 0) return "Today";
  return `${days}d ago`;
}

export default function AnalyticsPage() {
  const { data: momentum, isLoading } = useMomentum();
  const overdue =
    momentum?.typicalGapDays != null &&
    momentum.daysSinceLast != null &&
    momentum.daysSinceLast > momentum.typicalGapDays;
  const gymDayDates = momentum?.gymDayDates ?? [];

  return (
    <div className="p-4 space-y-6 pb-24">
      <h1 className="text-xl font-semibold">Analytics</h1>

      {/* Where you are right now: the one thing to act on today. */}
      {isLoading ? (
        <Skeleton className="h-20 w-full bg-white/[0.05]" />
      ) : (
        <div className="glass rounded-xl p-4 space-y-3">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-xs text-muted-foreground">Last trained</div>
              <div className="font-mono text-2xl font-bold mt-0.5">
                {daysAgoLabel(momentum?.daysSinceLast)}
              </div>
            </div>
            {momentum?.typicalGapDays != null && (
              <div className="text-right">
                <div className="text-xs text-muted-foreground">Usual gap</div>
                <div className="font-mono text-2xl font-bold mt-0.5">
                  {momentum.typicalGapDays}d
                </div>
              </div>
            )}
          </div>
          {overdue && (
            <div className="flex items-center gap-2 text-xs text-amber-400 border border-amber-400/20 rounded-lg px-3 py-2 bg-amber-400/5">
              <Zap className="h-3.5 w-3.5 shrink-0" />
              <span>You usually train every {momentum?.typicalGapDays} days — time to go!</span>
            </div>
          )}
        </div>
      )}

      <ProgressSection />

      {!isLoading && gymDayDates.length > 0 && <TrainingHeatmap gymDayDates={gymDayDates} />}
    </div>
  );
}
