"use client";

import { ProgressSection } from "@/components/analytics/progress-section";
import { TrainingHeatmap } from "@/components/analytics/training-heatmap";
import { LoadError, loadFailed } from "@/components/layout/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { useMomentum } from "@/hooks/use-streak";

export default function AnalyticsPage() {
  const momentumQuery = useMomentum();
  const { data: momentum } = momentumQuery;
  const failed = loadFailed(momentumQuery);
  const gymDayDates = momentum?.gymDayDates ?? [];

  return (
    <div className="p-4 space-y-6">
      <header className="page-bar -mx-4 -mt-4 px-4 pt-5 pb-3 flex h-9 box-content items-center">
        <h1 className="text-lg font-bold leading-tight">Analytics</h1>
      </header>

      <ProgressSection />

      {failed && (
        <LoadError
          title="Couldn't load your gym days"
          onRetry={() => momentumQuery.refetch()}
          className="bg-card rounded-xl py-8"
        />
      )}
      {!momentum && !failed && (
        <div role="status" aria-label="Loading gym days" className="space-y-2">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      )}
      {gymDayDates.length > 0 && <TrainingHeatmap gymDayDates={gymDayDates} />}
    </div>
  );
}
