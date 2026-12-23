/** Epley estimated one-rep max. */
export function estimateOneRepMax(weight: number, reps: number): number {
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 100) / 100;
}

export type WeightedSet = {
  exerciseId: string;
  exerciseName: string;
  weight: number;
  /** YYYY-MM-DD gym day. */
  dateKey: string;
};

export type PersonalRecord = {
  exerciseId: string;
  exerciseName: string;
  weight: number;
  previousWeight: number;
  /** YYYY-MM-DD gym day. */
  dateKey: string;
};

/**
 * Weight PRs: a day whose heaviest set for an exercise beats every earlier day.
 * Warm-up ramps within one day count once, and the first day an exercise is
 * logged is a baseline, not a PR. Input must be ordered by date ascending.
 */
export function findWeightPRs(sets: WeightedSet[]): PersonalRecord[] {
  const byExercise = new Map<string, { name: string; days: Map<string, number> }>();
  for (const set of sets) {
    let entry = byExercise.get(set.exerciseId);
    if (!entry) {
      entry = { name: set.exerciseName, days: new Map() };
      byExercise.set(set.exerciseId, entry);
    }
    const dayMax = entry.days.get(set.dateKey);
    if (dayMax === undefined || set.weight > dayMax) entry.days.set(set.dateKey, set.weight);
  }

  const prs: PersonalRecord[] = [];
  for (const [exerciseId, { name, days }] of byExercise) {
    let best: number | null = null;
    for (const [dateKey, weight] of days) {
      if (best !== null && weight > best) {
        prs.push({ exerciseId, exerciseName: name, weight, previousWeight: best, dateKey });
      }
      if (best === null || weight > best) best = weight;
    }
  }
  return prs;
}

export type RepSet = {
  exerciseId: string;
  exerciseName: string;
  /** 0 for a bodyweight or timed set. */
  weight: number;
  /** Reps, or seconds for a timed exercise. */
  reps: number;
  /** YYYY-MM-DD gym day. */
  dateKey: string;
};

export type RepRecord = {
  exerciseId: string;
  exerciseName: string;
  /** The weight the extra reps were done at. */
  weight: number;
  reps: number;
  /** The most reps ever done at this weight or heavier before. */
  previousReps: number;
  /** YYYY-MM-DD gym day. */
  dateKey: string;
};

/**
 * Rep PRs: more reps at a weight than ever done before at that weight or
 * heavier, so adding a rep at the same weight counts, and so does a lighter
 * set that out-reps everything heavier. A day gives an exercise at most one (the heaviest weight it beat
 * its history at), and the first day an exercise is logged is a baseline.
 * Input must be ordered by date ascending.
 */
export function findRepPRs(sets: RepSet[]): RepRecord[] {
  type Entry = { name: string; days: Map<string, Map<number, number>> };
  const byExercise = new Map<string, Entry>();
  for (const set of sets) {
    if (set.reps <= 0) continue;
    let entry = byExercise.get(set.exerciseId);
    if (!entry) {
      entry = { name: set.exerciseName, days: new Map() };
      byExercise.set(set.exerciseId, entry);
    }
    let day = entry.days.get(set.dateKey);
    if (!day) {
      day = new Map();
      entry.days.set(set.dateKey, day);
    }
    day.set(set.weight, Math.max(day.get(set.weight) ?? 0, set.reps));
  }

  const prs: RepRecord[] = [];
  for (const [exerciseId, { name, days }] of byExercise) {
    // Most reps so far at each weight, from earlier days only.
    const best = new Map<number, number>();
    for (const [dateKey, day] of days) {
      let pr: RepRecord | null = null;
      for (const [weight, reps] of day) {
        let previousReps = 0;
        for (const [w, r] of best) if (w >= weight) previousReps = Math.max(previousReps, r);
        if (previousReps > 0 && reps > previousReps && (!pr || weight > pr.weight)) {
          pr = { exerciseId, exerciseName: name, weight, reps, previousReps, dateKey };
        }
      }
      if (pr) prs.push(pr);
      for (const [weight, reps] of day) best.set(weight, Math.max(best.get(weight) ?? 0, reps));
    }
  }
  return prs;
}

export type AnyPR =
  | ({ kind: "weight" } & PersonalRecord)
  | ({ kind: "reps" } & RepRecord);

/**
 * Every PR in the history, at most one per exercise per day: a weight PR, or
 * else a rep PR. A set without reps lifted nothing, so it never counts. Input
 * must be ordered by date ascending.
 */
export function findPRs(sets: RepSet[]): AnyPR[] {
  const weight = findWeightPRs(sets.filter((s) => s.weight > 0 && s.reps > 0));
  const done = new Set(weight.map((pr) => `${pr.exerciseId}|${pr.dateKey}`));
  return [
    ...weight.map((pr): AnyPR => ({ kind: "weight", ...pr })),
    ...findRepPRs(sets)
      .filter((pr) => !done.has(`${pr.exerciseId}|${pr.dateKey}`))
      .map((pr): AnyPR => ({ kind: "reps", ...pr })),
  ];
}

export type DayBest = {
  /** YYYY-MM-DD gym day. */
  date: string;
  oneRepMax: number;
};

export type LiftTrendResult = {
  start: DayBest;
  end: DayBest;
  /** Points for a sparkline, oldest first. */
  points: DayBest[];
  daysInPeriod: number;
};

// Days compared at each end of an in-period trend, so one light day doesn't define it.
const MAX_TREND_EDGE_DAYS = 3;

function best(points: DayBest[]): DayBest {
  return points.reduce((a, b) => (b.oneRepMax > a.oneRepMax ? b : a));
}

/**
 * Strength trend for one exercise over a period, from each day's best estimated
 * 1RM (all-time history, oldest first).
 *
 * - 2+ days in the period: best of the first few days vs best of the last few.
 * - 1 day in the period: that day vs the last time before it, however long ago,
 *   so someone who trains a lift rarely still sees how it compares.
 * - Otherwise null: nothing in the period, or no earlier day to compare with.
 */
export function liftTrend(days: DayBest[], periodStart: string): LiftTrendResult | null {
  const inPeriod = days.filter((d) => d.date >= periodStart);
  if (inPeriod.length === 0) return null;

  if (inPeriod.length >= 2) {
    const edge = Math.min(MAX_TREND_EDGE_DAYS, Math.max(1, Math.floor(inPeriod.length / 3)));
    return {
      start: best(inPeriod.slice(0, edge)),
      end: best(inPeriod.slice(-edge)),
      points: inPeriod,
      daysInPeriod: inPeriod.length,
    };
  }

  const before = days.filter((d) => d.date < periodStart);
  if (before.length === 0) return null;
  const baseline = before[before.length - 1];
  return {
    start: baseline,
    end: inPeriod[0],
    points: [...before.slice(-(MAX_TREND_EDGE_DAYS - 1)), inPeriod[0]],
    daysInPeriod: 1,
  };
}
