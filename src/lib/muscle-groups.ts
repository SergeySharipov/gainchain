import { type MuscleGroup } from "@prisma/client";

export type MuscleGroupConfig = {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  ringColor: string;
};

export const MUSCLE_GROUP_CONFIG: Record<MuscleGroup, MuscleGroupConfig> = {
  BACK: {
    label: "Back",
    color: "text-muscle-back",
    bgColor: "bg-muscle-back",
    borderColor: "border-muscle-back",
    ringColor: "ring-muscle-back",
  },
  BICEPS: {
    label: "Biceps",
    color: "text-muscle-biceps",
    bgColor: "bg-muscle-biceps",
    borderColor: "border-muscle-biceps",
    ringColor: "ring-muscle-biceps",
  },
  CHEST: {
    label: "Chest",
    color: "text-muscle-chest",
    bgColor: "bg-muscle-chest",
    borderColor: "border-muscle-chest",
    ringColor: "ring-muscle-chest",
  },
  LEGS: {
    label: "Legs",
    color: "text-muscle-legs",
    bgColor: "bg-muscle-legs",
    borderColor: "border-muscle-legs",
    ringColor: "ring-muscle-legs",
  },
  SHOULDERS: {
    label: "Shoulders",
    color: "text-muscle-shoulders",
    bgColor: "bg-muscle-shoulders",
    borderColor: "border-muscle-shoulders",
    ringColor: "ring-muscle-shoulders",
  },
  ABS: {
    label: "Abs",
    color: "text-muscle-abs",
    bgColor: "bg-muscle-abs",
    borderColor: "border-muscle-abs",
    ringColor: "ring-muscle-abs",
  },
};

export const MUSCLE_TARGETS: Record<MuscleGroup, number> = {
  BACK: 12,
  BICEPS: 10,
  CHEST: 12,
  LEGS: 14,
  SHOULDERS: 10,
  ABS: 8,
};

export const ALL_MUSCLE_GROUPS: MuscleGroup[] = [
  "BACK",
  "BICEPS",
  "CHEST",
  "LEGS",
  "SHOULDERS",
  "ABS",
];
