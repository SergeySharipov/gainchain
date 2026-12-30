/**
 * Every TanStack Query key, so a query and the mutations that refresh it can't
 * drift apart. Invalidating a key also covers the longer ones that start with
 * it: `analytics` refreshes `progress`, `strengthComparisons` and the rest.
 */
const analytics = ["analytics"] as const;
const calendar = ["calendar"] as const;
const previousSets = ["previous-sets"] as const;
const sessions = ["workout-session"] as const;
const strengthComparisons = [...analytics, "strength-comparison"] as const;

export const queryKeys = {
  analytics,
  exerciseStats: (exerciseId: string | null, period: string) =>
    [...analytics, "exercise-stats", exerciseId, period] as const,
  muscleRecency: [...analytics, "muscle-recency"] as const,
  /** Last trained dates before `before`, YYYY-MM-DD, or up to today. */
  muscleParts: (before?: string) => [...analytics, "muscle-parts", before ?? "today"] as const,
  musclePartHistory: (part: string) => [...analytics, "muscle-part-history", part] as const,
  progress: (period: string) => [...analytics, "progress", period] as const,
  strengthComparisons,
  strengthComparison: (exerciseId: string | null) => [...strengthComparisons, exerciseId] as const,
  workoutHistory: [...analytics, "history"] as const,

  calendar,
  calendarMonth: (year: number, month: number) => [...calendar, year, month] as const,

  exercises: (muscleGroup?: string) => ["exercises", muscleGroup] as const,
  // Plural since notes were added: settings saved on the device before that have none.
  exerciseSetting: (exerciseId: string) => ["exercise-settings", exerciseId] as const,

  goals: ["goals"] as const,
  measurements: ["measurements"] as const,
  measurementCategories: ["measurement-categories"] as const,
  momentum: ["momentum"] as const,
  nextWorkout: (before: string) => ["next-workout", before] as const,
  profile: ["profile"] as const,
  streak: ["streak"] as const,

  previousSets,
  previousSetsFor: (exerciseId: string, beforeDate?: string) =>
    [...previousSets, exerciseId, beforeDate ?? "today"] as const,

  sessions,
  /** The session on `date`, YYYY-MM-DD. */
  session: (date?: string) => [...sessions, date ?? "active"] as const,
  sessionSummary: (sessionId?: string) => ["workout-session-summary", sessionId] as const,
};
