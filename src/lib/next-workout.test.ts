import { describe, expect, it } from "vitest";
import type { MuscleGroup } from "@/types";
import { nextWorkout, planFromWorkout, type PastWorkout } from "./next-workout";

const w = (date: string, ...groups: MuscleGroup[]): PastWorkout => ({
  date,
  exercises: groups.map((g, i) => ({ id: `${date}-${i}`, name: g, muscleGroup: g })),
});

describe("nextWorkout", () => {
  it("is null with no history", () => {
    expect(nextWorkout([])).toBeNull();
  });

  it("returns the oldest day of a 3-day split, never the last one", () => {
    const push = w("2026-12-03", "CHEST", "SHOULDERS", "TRICEPS");
    const pull = w("2026-12-05", "BACK", "BICEPS");
    const legs = w("2026-12-08", "LEGS");
    expect(nextWorkout([legs, pull, push])).toBe(push);
  });

  it("skips older repeats of a split day trained since", () => {
    const pushOld = w("2026-11-26", "CHEST", "TRICEPS");
    const pullOld = w("2026-11-28", "BACK", "BICEPS");
    const legs = w("2026-12-01", "LEGS");
    const push = w("2026-12-03", "CHEST", "TRICEPS");
    const pull = w("2026-12-05", "BACK", "BICEPS");
    expect(nextWorkout([pull, push, legs, pullOld, pushOld])).toBe(legs);
  });

  it("returns the latest session when every workout trains the same groups", () => {
    const a = w("2026-12-01", "CHEST", "BACK", "LEGS");
    const b = w("2026-12-04", "CHEST", "BACK", "LEGS");
    expect(nextWorkout([b, a])).toBe(b);
  });

  it("doesn't let a group trained since water down an overdue one", () => {
    const chest = w("2026-12-09", "CHEST", "TRICEPS", "BICEPS");
    const legs = w("2026-12-12", "LEGS", "CALVES");
    const pull = w("2026-12-20", "BACK", "BICEPS", "ABS");
    expect(nextWorkout([pull, legs, chest])).toBe(chest);
  });

  it("favors the workout covering the most neglected groups", () => {
    const upper = w("2026-12-01", "CHEST", "BACK");
    const legsAndChest = w("2026-12-05", "LEGS", "CHEST");
    const chest = w("2026-12-08", "CHEST");
    expect(nextWorkout([chest, legsAndChest, upper])).toBe(upper);
  });
});

describe("planFromWorkout", () => {
  it("keeps each exercise with the sets it was done with", () => {
    const plan = planFromWorkout({
      date: "2026-12-03",
      exercises: [
        {
          id: "e1",
          name: "Bench Press",
          muscleGroup: "CHEST",
          sets: [
            { weight: 135, reps: 10 },
            { weight: null, reps: 12 },
          ],
        },
      ],
    });
    expect(plan).toEqual([
      {
        exerciseId: "e1",
        name: "Bench Press",
        muscleGroup: "CHEST",
        sets: [
          { weight: 135, reps: 10 },
          { weight: 0, reps: 12 },
        ],
      },
    ]);
  });

  it("drops sets without reps and exercises left with none", () => {
    const plan = planFromWorkout({
      date: "2026-12-03",
      exercises: [
        { id: "e1", name: "Plank", muscleGroup: "ABS", sets: [{ weight: null, reps: null }] },
        { id: "e2", name: "Row", muscleGroup: "BACK", sets: [{ weight: 50, reps: 0 }, { weight: 50, reps: 8 }] },
      ],
    });
    expect(plan.map((e) => [e.exerciseId, e.sets.length])).toEqual([["e2", 1]]);
  });

  it("trims to the plan limits", () => {
    const sets = Array.from({ length: 9 }, () => ({ weight: 5000, reps: 500 }));
    const plan = planFromWorkout({
      date: "2026-12-03",
      exercises: Array.from({ length: 10 }, (_, i) => ({
        id: `e${i}`,
        name: `Ex ${i}`,
        muscleGroup: "CHEST" as const,
        sets,
      })),
    });
    expect(plan).toHaveLength(8);
    expect(plan[0].sets).toHaveLength(6);
    expect(plan[0].sets[0]).toEqual({ weight: 2000, reps: 100 });
  });
});
