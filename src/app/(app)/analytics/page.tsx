"use client";

import { ProgressSection } from "@/components/analytics/progress-section";
import { TrainingHeatmap } from "@/components/analytics/training-heatmap";
import { useMomentum } from "@/hooks/use-streak";

export default function AnalyticsPage() {
  const { data: momentum, isLoading } = useMomentum();
  const gymDayDates = momentum?.gymDayDates ?? [];

  return (
    <div className="p-4 space-y-6">
      <h1 className="text-xl font-semibold">Analytics</h1>

      <ProgressSection />

      {!isLoading && gymDayDates.length > 0 && <TrainingHeatmap gymDayDates={gymDayDates} />}
    </div>
  );
}
