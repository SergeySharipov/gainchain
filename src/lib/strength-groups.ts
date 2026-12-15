/**
 * How lifters are grouped for strength comparisons. Shared by the script that
 * builds the norms (scripts/build-strength-norms.ts) and the lookup that reads
 * them, so both put a lifter in the same group.
 */

export type ReferenceLift = "squat" | "bench" | "deadlift";
export type Sex = "MALE" | "FEMALE";

export const REFERENCE_LIFTS: ReferenceLift[] = ["squat", "bench", "deadlift"];

/** Percentiles stored for each group; others are interpolated between them. */
export const NORM_PERCENTILES = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 99];

/** Fewer lifters than this and a group's percentiles are too noisy to show. */
export const MIN_GROUP_SIZE = 200;

/** First age of each band; the last band is open-ended. */
export const AGE_BAND_STARTS = [16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70];

/** IPF weight classes: upper limits in kg. Anyone heavier is in the open top class. */
export const WEIGHT_CLASSES_KG: Record<Sex, number[]> = {
  MALE: [59, 66, 74, 83, 93, 105, 120],
  FEMALE: [47, 52, 57, 63, 69, 76, 84],
};

export type AgeBand = { from: number; to: number | null };
export type WeightClass = { fromKg: number; toKg: number | null };

export function ageBand(age: number): AgeBand | null {
  if (age < AGE_BAND_STARTS[0]) return null;
  const i = AGE_BAND_STARTS.findLastIndex((start) => age >= start);
  const next = AGE_BAND_STARTS[i + 1];
  return { from: AGE_BAND_STARTS[i], to: next === undefined ? null : next - 1 };
}

/** The class a bodyweight falls in: above the previous limit, up to and including its own. */
export function weightClass(sex: Sex, bodyweightKg: number): WeightClass {
  const limits = WEIGHT_CLASSES_KG[sex];
  const i = limits.findIndex((limit) => bodyweightKg <= limit);
  if (i === -1) return { fromKg: limits[limits.length - 1], toKg: null };
  return { fromKg: i === 0 ? 0 : limits[i - 1], toKg: limits[i] };
}

export function groupKey(lift: ReferenceLift, sex: Sex, band: AgeBand, cls: WeightClass): string {
  return `${lift}|${sex}|${band.from}|${cls.toKg ?? `${cls.fromKg}+`}`;
}

/**
 * How an exercise is compared: with a competition lift directly, or, with a
 * `ratio`, through an estimate of that lift: a 1RM of `ratio` x the lift's.
 */
export type LiftEquivalent = { lift: ReferenceLift; ratio?: number };

/**
 * Exercises that can be compared, by name. Ratios are rough rules of thumb for
 * a typical lifter, so a comparison through one is an estimate. Dumbbell
 * ratios are per dumbbell, as weights are logged. Left out: machine and cable
 * isolation (loads vary too much between machines), bodyweight and assisted
 * exercises (the logged weight isn't the load), timed exercises and calves.
 */
const LIFT_EQUIVALENTS: Record<string, LiftEquivalent> = {
  // Competition lifts.
  "Barbell Squat": { lift: "squat" },
  "Barbell Bench Press": { lift: "bench" },
  Deadlift: { lift: "deadlift" },
  "Sumo Deadlift": { lift: "deadlift" },

  // Pressing, from the bench press.
  "Incline Barbell Bench Press": { lift: "bench", ratio: 0.85 },
  "Decline Barbell Bench Press": { lift: "bench", ratio: 1.05 },
  "Close Grip Barbell Bench Press": { lift: "bench", ratio: 0.9 },
  "Smith Machine Bench Press": { lift: "bench", ratio: 1 },
  "Smith Machine Incline Bench Press": { lift: "bench", ratio: 0.85 },
  "Machine Chest Press": { lift: "bench", ratio: 0.9 },
  "Incline Machine Chest Press": { lift: "bench", ratio: 0.8 },
  "Dumbbell Bench Press": { lift: "bench", ratio: 0.37 },
  "Incline Dumbbell Bench Press": { lift: "bench", ratio: 0.32 },
  "Decline Dumbbell Bench Press": { lift: "bench", ratio: 0.38 },
  "Dumbbell Flyes": { lift: "bench", ratio: 0.15 },
  "Incline Dumbbell Flyes": { lift: "bench", ratio: 0.13 },
  "Overhead Press": { lift: "bench", ratio: 0.65 },
  "Seated Barbell Press": { lift: "bench", ratio: 0.62 },
  "Smith Machine Shoulder Press": { lift: "bench", ratio: 0.65 },
  "Machine Shoulder Press": { lift: "bench", ratio: 0.6 },
  "Seated Dumbbell Shoulder Press": { lift: "bench", ratio: 0.25 },
  "Standing Dumbbell Overhead Press": { lift: "bench", ratio: 0.23 },
  "Arnold Dumbbell Press": { lift: "bench", ratio: 0.21 },
  "Barbell Upright Row": { lift: "bench", ratio: 0.4 },
  "Barbell Front Raise": { lift: "bench", ratio: 0.25 },
  "Dumbbell Front Raise": { lift: "bench", ratio: 0.11 },
  "Dumbbell Lateral Raise": { lift: "bench", ratio: 0.1 },
  "Bent Over Dumbbell Reverse Fly": { lift: "bench", ratio: 0.08 },

  // Arms, from the bench press.
  "Barbell Curl": { lift: "bench", ratio: 0.45 },
  "EZ Bar Preacher Curl": { lift: "bench", ratio: 0.38 },
  "Reverse Barbell Curl": { lift: "bench", ratio: 0.35 },
  "Reverse EZ Bar Curl": { lift: "bench", ratio: 0.35 },
  "Standing Dumbbell Curl": { lift: "bench", ratio: 0.2 },
  "Supinating Dumbbell Biceps Curl": { lift: "bench", ratio: 0.2 },
  "Hammer Dumbbell Curl": { lift: "bench", ratio: 0.22 },
  "Cross-Body Hammer Curl": { lift: "bench", ratio: 0.21 },
  "Incline Hammer Curl": { lift: "bench", ratio: 0.18 },
  "Seated Incline Dumbbell Curl": { lift: "bench", ratio: 0.17 },
  "Dumbbell Concentration Curl": { lift: "bench", ratio: 0.17 },
  "Zottman Curl": { lift: "bench", ratio: 0.17 },
  "Spider Curl": { lift: "bench", ratio: 0.16 },
  "Lying Barbell Extension": { lift: "bench", ratio: 0.38 },
  "Seated French Press": { lift: "bench", ratio: 0.35 },
  "Seated Dumbbell Overhead Triceps Extension": { lift: "bench", ratio: 0.3 },
  "Lying Dumbbell Extension": { lift: "bench", ratio: 0.15 },
  "Dumbbell One-Arm Triceps Extension": { lift: "bench", ratio: 0.12 },
  "Triceps Dumbbell Kickback": { lift: "bench", ratio: 0.1 },

  // Legs, from the squat.
  "Front Barbell Squat": { lift: "squat", ratio: 0.85 },
  "Smith Machine Squat": { lift: "squat", ratio: 1 },
  "Hack Squat": { lift: "squat", ratio: 1 },
  "Leg Press": { lift: "squat", ratio: 1.8 },
  "Single-Leg Press": { lift: "squat", ratio: 0.8 },
  "Goblet Squat": { lift: "squat", ratio: 0.35 },
  "Dumbbell Squat": { lift: "squat", ratio: 0.3 },
  "Barbell Lunges": { lift: "squat", ratio: 0.55 },
  "Smith Machine Lunge": { lift: "squat", ratio: 0.55 },
  "Dumbbell Lunges": { lift: "squat", ratio: 0.25 },
  "Walking Lunges": { lift: "squat", ratio: 0.25 },
  "Reverse Lunge": { lift: "squat", ratio: 0.25 },
  "Bulgarian Split Squat": { lift: "squat", ratio: 0.25 },
  "Dumbbell Step Up": { lift: "squat", ratio: 0.22 },
  "Hip Thrust": { lift: "squat", ratio: 1.2 },
  "Smith Machine Hip Thrust": { lift: "squat", ratio: 1.2 },
  "Glute Bridge": { lift: "squat", ratio: 1 },

  // Hinging and pulling, from the deadlift.
  "Romanian Deadlift": { lift: "deadlift", ratio: 0.75 },
  "Rack Pull": { lift: "deadlift", ratio: 1.1 },
  "Good Morning": { lift: "deadlift", ratio: 0.4 },
  "Stiff-Legged Dumbbell Deadlifts": { lift: "deadlift", ratio: 0.3 },
  "Bent Over Row": { lift: "deadlift", ratio: 0.45 },
  "One Arm Dumbbell Row": { lift: "deadlift", ratio: 0.22 },
  "Incline Dumbbell Row": { lift: "deadlift", ratio: 0.17 },
  "Machine Row": { lift: "deadlift", ratio: 0.45 },
  "Seated Cable Row": { lift: "deadlift", ratio: 0.45 },
  "Wide Grip Seated Cable Row": { lift: "deadlift", ratio: 0.42 },
  "Lat Pull Down": { lift: "deadlift", ratio: 0.45 },
  "Close Grip Lat Pull Down": { lift: "deadlift", ratio: 0.45 },
  "Reverse Grip Lat Pull Down": { lift: "deadlift", ratio: 0.45 },
  "Machine Lat Pulldown": { lift: "deadlift", ratio: 0.45 },
  "Behind The Neck Lat Pull Down": { lift: "deadlift", ratio: 0.4 },
  "Barbell Shrug": { lift: "deadlift", ratio: 0.9 },
  "Smith Machine Shrug": { lift: "deadlift", ratio: 0.9 },
  "Dumbbell Shrugs": { lift: "deadlift", ratio: 0.35 },
};

export function liftEquivalentFor(exerciseName: string): LiftEquivalent | null {
  return LIFT_EQUIVALENTS[exerciseName] ?? null;
}
