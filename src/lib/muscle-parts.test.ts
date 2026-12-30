import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { MuscleGroup } from "@/types";
import {
  dayCoverage,
  EXERCISE_PARTS,
  exercisesForPart,
  groupOfPart,
  isMusclePart,
  MUSCLE_PART_CONFIG,
  MUSCLE_PARTS,
  partsOfExercise,
  partsOfGroup,
  type PartCoverage,
} from "./muscle-parts";

function seededNames(group: string): string[] {
  const seed = readFileSync(join(process.cwd(), "prisma/seed.ts"), "utf8");
  return [...seed.matchAll(/name: "([^"]+)",\s*muscleGroup: "([A-Z]+)"/g)]
    .filter((match) => match[2] === group)
    .map((match) => match[1]);
}

const log = (name: string, muscleGroup: MuscleGroup, sets: number) => ({
  exercise: { name, muscleGroup },
  sets: Array.from({ length: sets }),
});

describe("exercise labels", () => {
  it.each(Object.keys(MUSCLE_PARTS) as (keyof typeof MUSCLE_PARTS)[])(
    "labels exactly the seeded %s exercises",
    (group) => {
      const names = seededNames(group);
      expect(names.length).toBeGreaterThan(0);
      expect(Object.keys(EXERCISE_PARTS[group]).sort()).toEqual(names.sort());
    },
  );

  it("has a name, a group and exercises for every part", () => {
    const parts = Object.values(MUSCLE_PARTS).flat();
    expect(Object.keys(MUSCLE_PART_CONFIG).sort()).toEqual([...parts].sort());
    for (const part of parts) {
      expect(partsOfGroup(groupOfPart(part))).toContain(part);
      expect(exercisesForPart(part).length, part).toBeGreaterThan(0);
    }
  });

  it("gives no parts to an unknown exercise or a group that isn't split", () => {
    expect(partsOfExercise({ name: "Leg Curl", muscleGroup: "LEGS" })).toEqual([]);
    expect(partsOfExercise({ name: "Barbell Curl", muscleGroup: "BICEPS" })).toEqual([]);
    expect(partsOfGroup("BICEPS")).toEqual([]);
  });

  it("only accepts real parts", () => {
    expect(isMusclePart("LATS")).toBe(true);
    expect(isMusclePart("CHEST")).toBe(false);
    expect(isMusclePart("toString")).toBe(false);
  });
});

describe("dayCoverage", () => {
  const partsFor = (coverage: ReturnType<typeof dayCoverage>, group: MuscleGroup) =>
    Object.fromEntries(
      coverage.find((c) => c.group === group)!.parts.map((p) => [p.part, p]),
    ) as Record<string, PartCoverage>;

  it("adds up sets per part and shows the ones the day misses", () => {
    const chest = partsFor(
      dayCoverage([
        log("Barbell Bench Press", "CHEST", 3),
        log("Pec Dec", "CHEST", 3),
        log("Incline Dumbbell Bench Press", "CHEST", 4),
      ]),
      "CHEST",
    );
    expect(chest.MID_CHEST).toMatchObject({ sets: 6, covered: true });
    expect(chest.UPPER_CHEST).toMatchObject({ sets: 4, covered: true });
    expect(chest.LOWER_CHEST).toMatchObject({ sets: 0, covered: false });
  });

  it("counts a set for every part its exercise trains", () => {
    const legs = partsFor(dayCoverage([log("Romanian Deadlift", "LEGS", 3)]), "LEGS");
    expect(legs.HAMSTRINGS.sets).toBe(3);
    expect(legs.GLUTES.sets).toBe(3);
    expect(legs.QUADS.covered).toBe(false);
  });

  it("counts deadlifts for hamstrings and glutes on a leg day", () => {
    const legs = partsFor(
      dayCoverage([log("Deadlift", "BACK", 3), log("Leg Extension", "LEGS", 2)]),
      "LEGS",
    );
    expect(legs.HAMSTRINGS).toMatchObject({ sets: 3, covered: true });
    expect(legs.GLUTES).toMatchObject({ sets: 3, covered: true });
    expect(legs.QUADS).toMatchObject({ sets: 2, covered: true });
  });

  it("doesn't turn a back day with deadlifts into a leg day", () => {
    expect(dayCoverage([log("Deadlift", "BACK", 3)]).map((c) => c.group)).toEqual(["BACK"]);
  });

  it("treats an exercise without sets yet as covering its part", () => {
    const chest = partsFor(dayCoverage([log("Push Up", "CHEST", 0)]), "CHEST");
    expect(chest.MID_CHEST).toMatchObject({ sets: 0, covered: true });
  });

  it("leaves out groups that aren't split or aren't trained that day", () => {
    const coverage = dayCoverage([log("Barbell Curl", "BICEPS", 3), log("Pull Up", "BACK", 3)]);
    expect(coverage.map((c) => c.group)).toEqual(["BACK"]);
  });
});
