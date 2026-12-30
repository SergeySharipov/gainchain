import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  EXERCISE_PARTS,
  exercisesForPart,
  isMusclePart,
  MUSCLE_PART_CONFIG,
  MUSCLE_PARTS,
  partsOfExercise,
  partsOfGroup,
} from "./muscle-parts";

function seededNames(group: string): string[] {
  const seed = readFileSync(join(process.cwd(), "prisma/seed.ts"), "utf8");
  return [...seed.matchAll(/name: "([^"]+)",\s*muscleGroup: "([A-Z]+)"/g)]
    .filter((match) => match[2] === group)
    .map((match) => match[1]);
}

describe("exercise labels", () => {
  it.each(Object.keys(MUSCLE_PARTS) as (keyof typeof MUSCLE_PARTS)[])(
    "labels exactly the seeded %s exercises",
    (group) => {
      const names = seededNames(group);
      expect(names.length).toBeGreaterThan(0);
      expect(Object.keys(EXERCISE_PARTS[group]).sort()).toEqual(names.sort());
    },
  );

  it("has a name and exercises for every part", () => {
    const parts = Object.values(MUSCLE_PARTS).flat();
    expect(Object.keys(MUSCLE_PART_CONFIG).sort()).toEqual([...parts].sort());
    for (const part of parts) {
      expect(exercisesForPart(part).length, part).toBeGreaterThan(0);
    }
  });

  it("gives no parts to an unknown exercise or a group that isn't split", () => {
    expect(partsOfExercise({ name: "Leg Curl", muscleGroup: "LEGS" })).toEqual([]);
    expect(partsOfExercise({ name: "Barbell Curl", muscleGroup: "BICEPS" })).toEqual([]);
    expect(partsOfGroup("BICEPS")).toEqual([]);
  });

  it("counts deadlifts, a back exercise, for hamstrings and glutes", () => {
    const parts = partsOfExercise({ name: "Deadlift", muscleGroup: "BACK" });
    expect(parts).toEqual(expect.arrayContaining(["HAMSTRINGS", "GLUTES"]));
  });

  it("only accepts real parts", () => {
    expect(isMusclePart("LATS")).toBe(true);
    expect(isMusclePart("CHEST")).toBe(false);
    expect(isMusclePart("toString")).toBe(false);
  });
});
