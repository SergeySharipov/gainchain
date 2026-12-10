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
