"use client";

import type { WorkoutSessionWithDetails } from "@/types";

export function fmtDuration(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  const ss = sec.toString().padStart(2, "0");
  return h > 0 ? `${h}:${m.toString().padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

function average(values: number[]) {
  return values.length
    ? values.reduce((a, b) => a + b, 0) / values.length
    : null;
}

/** Pacing derived from completed-set timestamps; null when too little data. */
export function computePacing(session: WorkoutSessionWithDetails) {
  const sets = session.exerciseLogs
    .flatMap((log) =>
      log.sets
        .filter((s) => s.completed)
        .map((s) => ({ logId: log.id, t: new Date(s.timestamp).getTime() })),
    )
    .sort((a, b) => a.t - b.t);
  if (sets.length < 2) return null;

  const setGaps = sets.slice(1).map((s, i) => s.t - sets[i].t);

  const spans = new Map<string, { first: number; last: number }>();
  for (const s of sets) {
    const span = spans.get(s.logId);
    if (span) span.last = s.t;
    else spans.set(s.logId, { first: s.t, last: s.t });
  }
  const ordered = [...spans.values()].sort((a, b) => a.first - b.first);
  const exerciseGaps = ordered
    .slice(1)
    .map((span, i) => span.first - ordered[i].last)
    .filter((gap) => gap > 0);

  return {
    elapsed: sets[sets.length - 1].t - sets[0].t,
    avgSet: average(setGaps),
    avgExercise: average(exerciseGaps),
  };
}

export function SessionSummary({
  session,
}: {
  session: WorkoutSessionWithDetails | null;
}) {
  if (!session) return null;

  const exerciseCount = session.exerciseLogs.length;
  const completedSets = session.exerciseLogs.flatMap((log) =>
    log.sets.filter((s) => s.completed),
  );
  const setCount = completedSets.length;
  const totalVolume = completedSets.reduce(
    (acc, set) => acc + (set.weight ?? 0) * (set.reps ?? 0),
    0,
  );

  const stats = [
    { value: exerciseCount, label: "EXS" },
    { value: setCount, label: "SETS" },
    { value: Math.round(totalVolume).toLocaleString(), label: "LB" },
  ];

  const pacing = computePacing(session);
  const pacingStats = pacing
    ? [
        { value: fmtDuration(pacing.elapsed), label: "ELAPSED" },
        pacing.avgSet != null && {
          value: fmtDuration(pacing.avgSet),
          label: "/ SET",
        },
        pacing.avgExercise != null && {
          value: fmtDuration(pacing.avgExercise),
          label: "/ EXERCISE",
        },
      ].filter((x): x is { value: string; label: string } => !!x)
    : [];

  return (
    <div className="px-4 py-2">
      <div className="flex items-center justify-center gap-2">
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
      {pacingStats.length > 0 && (
        <div
          className="mt-1 flex items-center justify-center gap-2 font-mono text-xs text-muted-foreground tabular-nums"
          title="Time between completed sets"
        >
          {pacingStats.map((stat, i) => (
            <span key={stat.label} className="flex items-center gap-2">
              {i > 0 && <span>&middot;</span>}
              <span>
                <span className="font-semibold text-foreground">
                  {stat.value}
                </span>{" "}
                {stat.label}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
