"use client";

import dynamic from "next/dynamic";
import { useWeeklyVolume, useProgress, useWorkoutHistory } from "@/hooks/use-analytics";
import { Skeleton } from "@/components/ui/skeleton";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import type { MuscleGroup } from "@/types";

const VolumeChart = dynamic(() => import("@/components/analytics/volume-bar-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full bg-white/[0.05]" />,
});

const ProgressChart = dynamic(() => import("@/components/analytics/progress-line-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-48 w-full bg-white/[0.05]" />,
});

export default function AnalyticsPage() {
  const { data: volumeData, isLoading: volumeLoading } = useWeeklyVolume();
  const { data: progressData, isLoading: progressLoading } = useProgress();
  const { data: historyData, isLoading: historyLoading } = useWorkoutHistory();

  return (
    <div className="p-4 space-y-6">
      <h1 className="text-xl font-semibold">Analytics</h1>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="glass rounded-xl p-4">
          <div className="text-xs text-muted-foreground">This Week</div>
          <div className="font-mono text-2xl font-bold text-cyan">
            {volumeData?.reduce((acc, d) => acc + d.sets, 0) ?? 0}
          </div>
          <div className="text-xs text-muted-foreground">total sets</div>
        </div>
        <div className="glass rounded-xl p-4">
          <div className="text-xs text-muted-foreground">Volume</div>
          <div className="font-mono text-2xl font-bold text-foreground">
            {(
              volumeData?.reduce((acc, d) => acc + d.volume, 0) ?? 0
            ).toLocaleString()}
          </div>
          <div className="text-xs text-muted-foreground">LB lifted</div>
        </div>
      </div>

      {/* Weekly Volume Chart */}
      <div className="glass rounded-xl p-4 space-y-3">
        <h3 className="font-semibold text-sm">Weekly Volume by Muscle</h3>
        {volumeLoading ? (
          <Skeleton className="h-64 w-full bg-white/[0.05]" />
        ) : (
          <VolumeChart data={volumeData ?? []} />
        )}
      </div>

      {/* Progress Over Time */}
      <div className="glass rounded-xl p-4 space-y-3">
        <h3 className="font-semibold text-sm">Progress (8 Weeks)</h3>
        {progressLoading ? (
          <Skeleton className="h-48 w-full bg-white/[0.05]" />
        ) : (
          <ProgressChart data={progressData ?? []} />
        )}
      </div>

      {/* Workout History */}
      <div className="space-y-3">
        <h3 className="font-semibold text-sm">Workout History</h3>
        {historyLoading ? (
          <>
            <Skeleton className="h-20 w-full bg-white/[0.05]" />
            <Skeleton className="h-20 w-full bg-white/[0.05]" />
          </>
        ) : historyData?.items.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-sm">
            No workouts yet. Start your first session!
          </div>
        ) : (
          historyData?.items.map((item) => (
            <div key={item.id} className="glass rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {new Date(item.date).toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                  })}
                </span>
                <span className="font-mono text-xs text-amber">
                  +{item.totalBTCEarned} BTC
                </span>
              </div>
              <div className="flex gap-2 flex-wrap">
                {item.muscleGroups.map((mg) => (
                  <span
                    key={mg}
                    className={`text-[10px] px-2 py-0.5 rounded-full ${MUSCLE_GROUP_CONFIG[mg as MuscleGroup]?.bgColor} text-white`}
                  >
                    {MUSCLE_GROUP_CONFIG[mg as MuscleGroup]?.label}
                  </span>
                ))}
              </div>
              <div className="flex gap-4 text-xs text-muted-foreground font-mono">
                <span>{item.exerciseCount} exs</span>
                <span>{item.setCount} sets</span>
                <span>{item.totalVolume.toLocaleString()} lb</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
