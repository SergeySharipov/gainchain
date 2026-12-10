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

/**
 * A gap between completed sets longer than this isn't rest: it's a set logged
 * or added later (from home, the next day), so it doesn't count as workout time.
 */
export const MAX_SET_GAP_MS = 45 * 60 * 1000;

/**
 * Pacing derived from completed-set timestamps; null when too little data.
 * Sets are split wherever a gap exceeds MAX_SET_GAP_MS, and only the run with
 * the most sets (the actual gym visit) is timed.
 */
export function computePacing(session: WorkoutSessionWithDetails) {
  const all = session.exerciseLogs
    .flatMap((log) =>
      log.sets
        .filter((s) => s.completed)
        .map((s) => ({ logId: log.id, t: new Date(s.timestamp).getTime() })),
    )
    .sort((a, b) => a.t - b.t);

  const runs: (typeof all)[] = [];
  for (const s of all) {
    const run = runs[runs.length - 1];
    if (run && s.t - run[run.length - 1].t <= MAX_SET_GAP_MS) run.push(s);
    else runs.push([s]);
  }
  // Most sets wins; on a tie, the earlier run (logging later is the stray part).
  const sets = runs.reduce<typeof all>((best, run) => (run.length > best.length ? run : best), []);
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

/** One line under the header: exercises, completed sets, time since the first set. */
export function SessionSummary({
  session,
}: {
  session: WorkoutSessionWithDetails | null;
}) {
  if (!session) return null;

  const exerciseCount = session.exerciseLogs.length;
  const setCount = session.exerciseLogs.reduce(
    (n, log) => n + log.sets.filter((s) => s.completed).length,
    0,
  );
  const pacing = computePacing(session);
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

  const parts = [
    plural(exerciseCount, "exercise"),
    plural(setCount, "set"),
    ...(pacing ? [fmtDuration(pacing.elapsed)] : []),
  ];

  return (
    <div className="px-4 py-2 text-center font-mono text-xs text-muted-foreground tabular-nums">
      {parts.join(" · ")}
    </div>
  );
}
