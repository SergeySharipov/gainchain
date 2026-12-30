import type { MuscleGroup } from "@/types";

/**
 * The parts of the groups that are worth training from more than one angle.
 * Other groups aren't split.
 */
export const MUSCLE_PARTS = {
  CHEST: ["UPPER_CHEST", "MID_CHEST", "LOWER_CHEST"],
  BACK: ["LATS", "UPPER_BACK", "LOWER_BACK"],
  SHOULDERS: ["FRONT_DELTS", "SIDE_DELTS", "REAR_DELTS"],
  LEGS: ["QUADS", "HAMSTRINGS", "GLUTES"],
} as const satisfies Partial<Record<MuscleGroup, readonly string[]>>;

type SplitGroup = keyof typeof MUSCLE_PARTS;
export type MusclePart = (typeof MUSCLE_PARTS)[SplitGroup][number];

/** `label` reads next to its group's name; `fullLabel` stands on its own. */
export const MUSCLE_PART_CONFIG: Record<MusclePart, { label: string; fullLabel: string }> = {
  UPPER_CHEST: { label: "Upper", fullLabel: "Upper chest" },
  MID_CHEST: { label: "Mid", fullLabel: "Mid chest" },
  LOWER_CHEST: { label: "Lower", fullLabel: "Lower chest" },
  LATS: { label: "Lats", fullLabel: "Lats" },
  UPPER_BACK: { label: "Upper", fullLabel: "Upper back" },
  LOWER_BACK: { label: "Lower", fullLabel: "Lower back" },
  FRONT_DELTS: { label: "Front", fullLabel: "Front shoulders" },
  SIDE_DELTS: { label: "Side", fullLabel: "Side shoulders" },
  REAR_DELTS: { label: "Rear", fullLabel: "Rear shoulders" },
  QUADS: { label: "Quads", fullLabel: "Quads" },
  HAMSTRINGS: { label: "Hamstrings", fullLabel: "Hamstrings" },
  GLUTES: { label: "Glutes", fullLabel: "Glutes" },
};

/** A part untrained for more days than this is overdue. */
export const PART_OVERDUE_DAYS = 7;

/**
 * The parts each exercise emphasizes, by its own group and its exact name in
 * prisma/seed.ts. A part can be of another group (deadlifts train hamstrings),
 * so a part can have sets its group's total doesn't count. Empty for an exercise
 * that targets none of them (adductors).
 */
export const EXERCISE_PARTS: Record<SplitGroup, Record<string, readonly MusclePart[]>> = {
  CHEST: {
    "Barbell Bench Press": ["MID_CHEST"],
    "Incline Barbell Bench Press": ["UPPER_CHEST"],
    "Decline Barbell Bench Press": ["LOWER_CHEST"],
    "Dumbbell Bench Press": ["MID_CHEST"],
    "Incline Dumbbell Bench Press": ["UPPER_CHEST"],
    "Decline Dumbbell Bench Press": ["LOWER_CHEST"],
    "Barbell Pullover": ["MID_CHEST"],
    "Dumbbell Pullover": ["MID_CHEST"],
    "Parallel Bar Chest Dips": ["LOWER_CHEST"],
    "Push Up": ["MID_CHEST"],
    "Dumbbell Flyes": ["MID_CHEST"],
    "Incline Dumbbell Flyes": ["UPPER_CHEST"],
    "Pec Dec": ["MID_CHEST"],
    "Cable Crossover": ["MID_CHEST", "LOWER_CHEST"],
    "Incline Machine Chest Press": ["UPPER_CHEST"],
    "Machine Chest Press": ["MID_CHEST"],
    "Smith Machine Bench Press": ["MID_CHEST"],
    "Smith Machine Incline Bench Press": ["UPPER_CHEST"],
    "Low-to-High Cable Fly": ["UPPER_CHEST"],
    // Feet up presses like an incline bench, hands up like a decline one.
    "Decline Push Up": ["UPPER_CHEST"],
    "Incline Push Up": ["LOWER_CHEST"],
  },
  BACK: {
    "Pull Up": ["LATS"],
    "Chin Up": ["LATS"],
    "Lat Pull Down": ["LATS"],
    "Behind The Neck Lat Pull Down": ["LATS"],
    "Bent Over Row": ["UPPER_BACK", "LATS"],
    "One Arm Dumbbell Row": ["LATS", "UPPER_BACK"],
    "Seated Cable Row": ["UPPER_BACK", "LATS"],
    Hyperextension: ["LOWER_BACK", "HAMSTRINGS", "GLUTES"],
    Deadlift: ["LOWER_BACK", "UPPER_BACK", "HAMSTRINGS", "GLUTES"],
    "T-Bar Row": ["UPPER_BACK", "LATS"],
    "Machine Row": ["UPPER_BACK", "LATS"],
    "Incline Dumbbell Row": ["UPPER_BACK", "LATS"],
    "Close Grip Lat Pull Down": ["LATS"],
    "Reverse Grip Lat Pull Down": ["LATS"],
    "Straight-Arm Cable Pulldown": ["LATS"],
    "Assisted Pull Up": ["LATS"],
    "Wide Grip Seated Cable Row": ["UPPER_BACK"],
    "Machine Lat Pulldown": ["LATS"],
    "Rack Pull": ["LOWER_BACK", "UPPER_BACK", "GLUTES"],
    "Good Morning": ["LOWER_BACK", "HAMSTRINGS", "GLUTES"],
  },
  SHOULDERS: {
    "Overhead Press": ["FRONT_DELTS"],
    "Seated Dumbbell Shoulder Press": ["FRONT_DELTS"],
    "Standing Dumbbell Overhead Press": ["FRONT_DELTS"],
    "Arnold Dumbbell Press": ["FRONT_DELTS", "SIDE_DELTS"],
    "Seated Barbell Press": ["FRONT_DELTS"],
    "Smith Machine Shoulder Press": ["FRONT_DELTS"],
    "Barbell Upright Row": ["SIDE_DELTS"],
    "Dumbbell Lateral Raise": ["SIDE_DELTS"],
    "Bent Over Dumbbell Reverse Fly": ["REAR_DELTS"],
    "Cable Rope Rear-Delt Rows": ["REAR_DELTS"],
    "Barbell Front Raise": ["FRONT_DELTS"],
    "Machine Shoulder Press": ["FRONT_DELTS"],
    "Reverse Pec Dec": ["REAR_DELTS"],
    "Face Pull": ["REAR_DELTS"],
    "Cable Lateral Raise": ["SIDE_DELTS"],
    "Machine Lateral Raise": ["SIDE_DELTS"],
    "Dumbbell Front Raise": ["FRONT_DELTS"],
    "Cable Front Raise": ["FRONT_DELTS"],
    "Landmine Press": ["FRONT_DELTS"],
  },
  LEGS: {
    "Romanian Deadlift": ["HAMSTRINGS", "GLUTES"],
    "Stiff-Legged Dumbbell Deadlifts": ["HAMSTRINGS", "GLUTES"],
    "Single Leg Deadlift": ["HAMSTRINGS", "GLUTES"],
    "Leg Press": ["QUADS", "GLUTES"],
    "Barbell Squat": ["QUADS", "GLUTES"],
    "Front Barbell Squat": ["QUADS"],
    "Dumbbell Squat": ["QUADS", "GLUTES"],
    "Smith Machine Squat": ["QUADS", "GLUTES"],
    "Dumbbell Lunges": ["QUADS", "GLUTES"],
    "Barbell Lunges": ["QUADS", "GLUTES"],
    "Dumbbell Step Up": ["QUADS", "GLUTES"],
    "Seated Leg Curl": ["HAMSTRINGS"],
    "Lying Leg Curl": ["HAMSTRINGS"],
    "Leg Extension": ["QUADS"],
    "Hip Adduction": [],
    "Hip Abduction": ["GLUTES"],
    "Side-Lying Adductor": [],
    "Jump Squats": ["QUADS", "GLUTES"],
    Burpee: ["QUADS"],
    "Mountain Climber": [],
    "Hip Thrust": ["GLUTES"],
    "Smith Machine Hip Thrust": ["GLUTES"],
    "Bulgarian Split Squat": ["QUADS", "GLUTES"],
    "Goblet Squat": ["QUADS", "GLUTES"],
    "Hack Squat": ["QUADS"],
    "Walking Lunges": ["QUADS", "GLUTES"],
    "Reverse Lunge": ["QUADS", "GLUTES"],
    "Glute Kickback": ["GLUTES"],
    "Glute Bridge": ["GLUTES"],
    "Sumo Deadlift": ["GLUTES", "QUADS"],
    "Standing Leg Curl": ["HAMSTRINGS"],
    "Single-Leg Press": ["QUADS", "GLUTES"],
    "Cable Pull Through": ["GLUTES", "HAMSTRINGS"],
    "Nordic Hamstring Curl": ["HAMSTRINGS"],
    "Smith Machine Lunge": ["QUADS", "GLUTES"],
    "Box Jump": ["QUADS", "GLUTES"],
    "Wall Sit": ["QUADS"],
  },
};

type NamedExercise = { name: string; muscleGroup: MuscleGroup };

/** The parts `group` is split into; none for a group that isn't split. */
export function partsOfGroup(group: MuscleGroup): readonly MusclePart[] {
  return group in MUSCLE_PARTS ? MUSCLE_PARTS[group as SplitGroup] : [];
}

/** The parts an exercise emphasizes; none if it has no label or its group isn't split. */
export function partsOfExercise({ name, muscleGroup }: NamedExercise): readonly MusclePart[] {
  const labels: Record<string, readonly MusclePart[]> | undefined =
    muscleGroup in EXERCISE_PARTS ? EXERCISE_PARTS[muscleGroup as SplitGroup] : undefined;
  return labels?.[name] ?? [];
}

export function isMusclePart(value: string): value is MusclePart {
  return Object.hasOwn(MUSCLE_PART_CONFIG, value);
}

export function groupOfPart(part: MusclePart): MuscleGroup {
  const groups = Object.keys(MUSCLE_PARTS) as SplitGroup[];
  return groups.find((group) => partsOfGroup(group).includes(part))!;
}

/** The exercises, of any group, that emphasize `part`. */
export function exercisesForPart(part: MusclePart): NamedExercise[] {
  return (Object.keys(EXERCISE_PARTS) as SplitGroup[]).flatMap((muscleGroup) =>
    Object.entries(EXERCISE_PARTS[muscleGroup])
      .filter(([, parts]) => parts.includes(part))
      .map(([name]) => ({ name, muscleGroup })),
  );
}

export type PartCoverage = {
  part: MusclePart;
  sets: number;
  /** An exercise for it is there, even if it has no sets yet. */
  covered: boolean;
};

/**
 * How a day's exercises cover the parts of each split group they belong to, in
 * the order the groups come up. Planned and completed sets both count. A part
 * of another group counts only on a day that group has an exercise of its own:
 * deadlifts on a back day don't make it a leg day that misses quads.
 */
export function dayCoverage(
  logs: { exercise: NamedExercise; sets: unknown[] }[],
): { group: MuscleGroup; parts: PartCoverage[] }[] {
  const groups = [...new Set(logs.map((log) => log.exercise.muscleGroup))];
  return groups
    .filter((group) => partsOfGroup(group).length > 0)
    .map((group) => ({
      group,
      parts: partsOfGroup(group).map((part) => {
        const forPart = logs.filter((log) => partsOfExercise(log.exercise).includes(part));
        return {
          part,
          sets: forPart.reduce((sum, log) => sum + log.sets.length, 0),
          covered: forPart.length > 0,
        };
      }),
    }));
}
