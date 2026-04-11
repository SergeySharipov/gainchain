"use client";

import { useMonthlySummary, useMuscleRecency, useRecentPRs, useWorkoutHistory } from "@/hooks/use-analytics";
import { Skeleton } from "@/components/ui/skeleton";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import type { MuscleGroup } from "@/types";
import { Trophy, TrendingUp, TrendingDown, Minus } from "lucide-react";

function Delta({ current, previous }: { current: number; previous: number }) {
  const diff = current - previous;
  if (diff === 0 || previous === 0) return <Minus className="h-3 w-3 text-muted-foreground inline" />;
  const pct = Math.round(Math.abs(diff / previous) * 100);
  if (diff > 0) return <span className="text-green-400 text-xs flex items-center gap-0.5"><TrendingUp className="h-3 w-3" />+{pct}%</span>;
  return <span className="text-red-400 text-xs flex items-center gap-0.5"><TrendingDown className="h-3 w-3" />-{pct}%</span>;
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
  const { data: historyData, isLoading: historyLoading } = useWorkoutHistory();

  const now = new Date();
  const monthName = now.toLocaleString("en-US", { month: "long" });
  const lastMonthName = new Date(now.getFullYear(), now.getMonth() - 1, 1).toLocaleString("en-US", { month: "long" });

  return (
    <div className="p-4 space-y-6">
      <h1 className="text-xl font-semibold">Analytics</h1>

      {/* Monthly Comparison */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">{monthName} vs {lastMonthName}</h3>
        </div>
        {monthlyLoading ? (
          <Skeleton className="h-24 w-full bg-white/[0.05]" />
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "Sessions", cur: monthly?.thisMonth.sessions ?? 0, prev: monthly?.lastMonth.sessions ?? 0 },
              { label: "Sets", cur: monthly?.thisMonth.sets ?? 0, prev: monthly?.lastMonth.sets ?? 0 },
              { label: "Volume", cur: monthly?.thisMonth.volume ?? 0, prev: monthly?.lastMonth.volume ?? 0 },
            ].map(({ label, cur, prev }) => (
              <div key={label} className="glass rounded-xl p-3 space-y-1">
                <div className="text-xs text-muted-foreground">{label}</div>
                <div className="font-mono text-lg font-bold text-foreground">
                  {label === "Volume" ? cur.toLocaleString() : cur}
                </div>
                <Delta current={cur} previous={prev} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Muscle Recency */}
      <div className="space-y-2">
        <h3 className="font-semibold text-sm">Muscle Status</h3>
        {muscleLoading ? (
          <Skeleton className="h-32 w-full bg-white/[0.05]" />
        ) : muscleData?.length === 0 ? (
          <div className="glass rounded-xl p-4 text-xs text-muted-foreground">No sessions yet.</div>
        ) : (
          <div className="glass rounded-xl divide-y divide-white/[0.05]">
            {muscleData?.map((item) => {
              const config = MUSCLE_GROUP_CONFIG[item.muscleGroup as MuscleGroup];
              return (
                <div key={item.muscleGroup} className="flex items-center justify-between px-4 py-3">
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
          <div className="glass rounded-xl p-4 text-xs text-muted-foreground">No PRs yet — keep lifting!</div>
        ) : (
          <div className="glass rounded-xl divide-y divide-white/[0.05]">
            {prs?.map((pr, i) => (
              <div key={i} className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span className="text-sm truncate">{pr.exerciseName}</span>
                </div>
                <div className="text-right shrink-0 ml-3">
                  <div className="flex items-center justify-end gap-1.5">
                    <span className="font-mono text-sm font-semibold text-foreground">{pr.weight} lb</span>
                    {pr.previousWeight === 0 ? (
                      <span className="text-[10px] text-amber-400 font-medium">first!</span>
                    ) : (
                      <span className="text-[10px] text-green-400 font-medium">+{pr.weight - pr.previousWeight} lb</span>
                    )}
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    {new Date(pr.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </div>
                </div>
              </div>
            ))}
          </div>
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
