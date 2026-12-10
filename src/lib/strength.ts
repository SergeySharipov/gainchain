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
