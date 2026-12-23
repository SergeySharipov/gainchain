/** An exercise in an AI-generated workout plan, ready to show and to add. */
export type GeneratedExercise = {
  exerciseId: string;
  name: string;
  muscleGroup: string;
  /** The sets' reps are seconds. */
  isTimeBased?: boolean;
  sets: { weight: number; reps: number }[];
};

export const PLAN_LIMITS = {
  EXERCISES: 8,
  SETS: 6,
  MAX_WEIGHT: 2000,
  MAX_REPS: 100,
} as const;

/** "135 lb × 8 reps", or "60 s" for a timed exercise. */
export function planSetLabel(set: { weight: number; reps: number }, isTimeBased = false): string {
  const amount = isTimeBased ? `${set.reps} s` : `${set.reps} ${set.reps === 1 ? "rep" : "reps"}`;
  return set.weight > 0 ? `${set.weight} lb × ${amount}` : amount;
}

const LB_PER_KG = 2.20462;

/** A weight from a reply in pounds, as sets store it; kg to the nearest half pound. */
function toPounds(weight: number, unit: unknown): number {
  const isKg = typeof unit === "string" && /^kgs?$/i.test(unit.trim());
  return isKg ? Math.round(weight * LB_PER_KG * 2) / 2 : weight;
}

type KnownExercise = { id: string; name: string; muscleGroup: string; isTimeBased?: boolean };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Keep the usable part of a model's JSON reply: exercises that exist, named as
 * in the database, with numeric sets clamped to sane ranges and weights the
 * model marked as kg turned into pounds. Returns null when
 * the reply has no `exercises` list at all, so the caller can report a failed
 * generation instead of crashing on it.
 */
export function sanitizeGeneratedPlan(
  reply: unknown,
  known: KnownExercise[],
): GeneratedExercise[] | null {
  if (!isObject(reply) || !Array.isArray(reply.exercises)) return null;

  const byId = new Map(known.map((e) => [e.id, e]));
  return reply.exercises
    .flatMap((item) => {
      if (!isObject(item) || typeof item.exerciseId !== "string") return [];
      const exercise = byId.get(item.exerciseId);
      if (!exercise) return [];
      const sets = Array.isArray(item.sets) ? item.sets.filter(isObject) : [];
      return [
        {
          exerciseId: exercise.id,
          name: exercise.name,
          muscleGroup: exercise.muscleGroup,
          isTimeBased: exercise.isTimeBased,
          sets: sets.slice(0, PLAN_LIMITS.SETS).map((s) => ({
            weight: Math.max(0, Math.min(toPounds(Number(s.weight) || 0, item.unit), PLAN_LIMITS.MAX_WEIGHT)),
            reps: Math.max(1, Math.min(Math.round(Number(s.reps)) || 10, PLAN_LIMITS.MAX_REPS)),
          })),
        },
      ];
    })
    .slice(0, PLAN_LIMITS.EXERCISES);
}
