"use client";

import type { WorkoutSessionWithDetails } from "@/types";

export function SessionSummary({
  session,
}: {
  session: WorkoutSessionWithDetails | null;
}) {
  if (!session) return null;

  const exerciseCount = session.exerciseLogs.length;
  const completedSets = session.exerciseLogs.flatMap((log) =>
    log.sets.filter((s) => s.completed)
  );
  const setCount = completedSets.length;
  const totalVolume = completedSets.reduce(
    (acc, set) => acc + (set.weight ?? 0) * (set.reps ?? 0),
    0
  );

  const stats = [
    { value: exerciseCount, label: "EXS" },
    { value: setCount, label: "SETS" },
    { value: Math.round(totalVolume).toLocaleString(), label: "LB" },
  ];

  return (
    <div className="flex items-center justify-center gap-2 px-4 py-2">
      {stats.map((stat, i) => (
        <span key={stat.label} className="flex items-center gap-2">
          {i > 0 && (
            <span className="text-muted-foreground text-xs">&middot;</span>
          )}
          <span className="font-mono text-sm text-muted-foreground">
            <span className="text-foreground font-bold">{stat.value}</span>{" "}
            {stat.label}
          </span>
        </span>
      ))}
    </div>
  );
}
