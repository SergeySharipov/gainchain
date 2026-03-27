import type {
  Exercise,
  ExerciseLog,
  ExerciseSet,
  WorkoutSession,
  MuscleGroup,
  Difficulty,
} from "@prisma/client";

export type { Exercise, ExerciseLog, ExerciseSet, WorkoutSession, MuscleGroup, Difficulty };

export type ExerciseLogWithDetails = ExerciseLog & {
  exercise: Exercise;
  sets: ExerciseSet[];
};

export type WorkoutSessionWithDetails = WorkoutSession & {
  exerciseLogs: ExerciseLogWithDetails[];
};

export type SetInput = {
  weight: number;
  reps: number;
  difficulty: Difficulty;
};

export type SessionSummary = {
  exerciseCount: number;
  setCount: number;
  totalVolume: number;
  totalBTC: number;
};

export type CalendarDay = {
  date: string;
  muscleGroups: MuscleGroup[];
};
