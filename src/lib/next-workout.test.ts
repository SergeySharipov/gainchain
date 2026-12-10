import { describe, expect, it } from "vitest";
import type { MuscleGroup } from "@/types";
import { nextWorkout, type PastWorkout } from "./next-workout";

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

  it("favors the workout covering the most neglected groups", () => {
    const upper = w("2026-12-01", "CHEST", "BACK");
    const legsAndChest = w("2026-12-05", "LEGS", "CHEST");
    const chest = w("2026-12-08", "CHEST");
    expect(nextWorkout([chest, legsAndChest, upper])).toBe(upper);
  });
});
