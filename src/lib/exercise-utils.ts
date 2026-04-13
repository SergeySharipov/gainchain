/**
 * Exercises where the "reps" field represents duration in seconds rather than repetitions.
 * These are typically isometric/hold exercises.
 */
const TIME_BASED_EXERCISE_KEYWORDS = [
  "plank",
  "side plank",
  "wall sit",
  "dead hang",
  "l-sit",
  "hollow hold",
  "superman hold",
  "static hold",
  "hang",
];

/**
 * Returns true if the exercise tracks duration (seconds) instead of repetitions.
 */
export function isTimeBasedExercise(exerciseName: string): boolean {
  const lower = exerciseName.toLowerCase();
  return TIME_BASED_EXERCISE_KEYWORDS.some((keyword) => lower.includes(keyword));
}
