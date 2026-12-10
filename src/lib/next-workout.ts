import type { MuscleGroup } from "@/types";

export type PastWorkout = {
  date: string; // YYYY-MM-DD
  exercises: { id: string; name: string; muscleGroup: MuscleGroup }[];
};

/**
 * Of the user's recent workouts, the one worth doing next: the one whose
 * muscle groups have gone untrained the longest. Each group's staleness is the
 * last date it was trained across all of `workouts`; a workout scores the mean
 * of its groups' last dates, and the oldest score wins, ties to the newest.
 *
 * This fits any routine without knowing it: on an A/B/C split it returns the
 * workout from three sessions back; for someone who always does the same
 * full-body day it returns that day; mixed in-between routines land on the
 * session that best covers what's been neglected.
 */
export function nextWorkout(workouts: PastWorkout[]): PastWorkout | null {
  const lastTrained = new Map<MuscleGroup, string>();
  for (const w of workouts) {
    for (const e of w.exercises) {
      const prev = lastTrained.get(e.muscleGroup);
      if (!prev || w.date > prev) lastTrained.set(e.muscleGroup, w.date);
    }
  }

  let best: { workout: PastWorkout; score: number } | null = null;
  for (const w of workouts) {
    const groups = [...new Set(w.exercises.map((e) => e.muscleGroup))];
    if (groups.length === 0) continue;
    const score =
      groups.reduce((sum, g) => sum + Date.parse(lastTrained.get(g)!), 0) / groups.length;
    if (!best || score < best.score || (score === best.score && w.date > best.workout.date)) {
      best = { workout: w, score };
    }
  }
  return best?.workout ?? null;
}
