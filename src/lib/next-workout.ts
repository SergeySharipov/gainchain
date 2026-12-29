import { PLAN_LIMITS, type GeneratedExercise } from "@/lib/generated-workout";
import type { MuscleGroup } from "@/types";

export type PastWorkout = {
  date: string; // YYYY-MM-DD
  exercises: {
    id: string;
    name: string;
    muscleGroup: MuscleGroup;
    isTimeBased?: boolean;
    /** The completed sets, in order; absent where the caller didn't load them. */
    sets?: { weight: number | null; reps: number | null }[];
  }[];
};

/**
 * Of the user's recent workouts, the one worth doing next: the one training the
 * muscle group that has gone untrained the longest. Each group's staleness is
 * the last date it was trained across all of `workouts`. Workouts are ranked by
 * their stalest group, ties by the mean of their groups' last dates, then the
 * newest.
 *
 * The stalest group comes first so that a group trained since (arms or abs added
 * to a chest day) can't make that day look fresher than it is.
 *
 * This fits any routine without knowing it: on an A/B/C split it returns the
 * workout from three sessions back; for someone who always does the same
 * full-body day it returns that day.
 */
export function nextWorkout(workouts: PastWorkout[]): PastWorkout | null {
  const lastTrained = new Map<MuscleGroup, string>();
  for (const w of workouts) {
    for (const e of w.exercises) {
      const prev = lastTrained.get(e.muscleGroup);
      if (!prev || w.date > prev) lastTrained.set(e.muscleGroup, w.date);
    }
  }

  let best: { workout: PastWorkout; oldest: number; mean: number } | null = null;
  for (const w of workouts) {
    const groups = [...new Set(w.exercises.map((e) => e.muscleGroup))];
    if (groups.length === 0) continue;
    const dates = groups.map((g) => Date.parse(lastTrained.get(g)!));
    const oldest = Math.min(...dates);
    const mean = dates.reduce((sum, d) => sum + d, 0) / dates.length;
    const diff = best ? oldest - best.oldest || mean - best.mean : -1;
    if (diff < 0 || (diff === 0 && w.date > best!.workout.date)) {
      best = { workout: w, oldest, mean };
    }
  }
  return best?.workout ?? null;
}

/**
 * A past workout as a plan to add today: each exercise with the sets it was
 * done with, trimmed to what a plan accepts. Sets without reps are dropped,
 * and so is an exercise left with none.
 */
export function planFromWorkout(workout: PastWorkout): GeneratedExercise[] {
  return workout.exercises
    .map((e) => ({
      exerciseId: e.id,
      name: e.name,
      muscleGroup: e.muscleGroup,
      isTimeBased: e.isTimeBased,
      sets: (e.sets ?? [])
        .filter((s) => s.reps != null && s.reps >= 1)
        .slice(0, PLAN_LIMITS.SETS)
        .map((s) => ({
          weight: Math.min(Math.max(s.weight ?? 0, 0), PLAN_LIMITS.MAX_WEIGHT),
          reps: Math.min(s.reps!, PLAN_LIMITS.MAX_REPS),
        })),
    }))
    .filter((e) => e.sets.length > 0)
    .slice(0, PLAN_LIMITS.EXERCISES);
}
