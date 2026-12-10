import { describe, expect, it } from "vitest";
import type { Goal } from "@/hooks/use-goals";
import { closestGoal, staleMeasurementDays, weekGymDays } from "./today";

describe("weekGymDays", () => {
  // 2026-12-10 is a Thursday; its week runs Sun Dec 6 – Sat Dec 12.
  const today = "2026-12-10";

  it("flags only the days of this Sunday-to-Saturday week", () => {
    expect(
      weekGymDays(["2026-12-05", "2026-12-06", "2026-12-08", "2026-12-10", "2026-12-13"], today),
    ).toEqual([true, false, true, false, true, false, false]);
  });

  it("is all false with no gym days", () => {
    expect(weekGymDays([], today)).toEqual(Array(7).fill(false));
  });

  it("puts a Sunday today at the start of the week", () => {
    expect(weekGymDays(["2026-12-05", "2026-12-06"], "2026-12-06")).toEqual([
      true, false, false, false, false, false, false,
    ]);
  });
});

describe("closestGoal", () => {
  const goal = (over: Partial<Goal>): Goal => ({
    id: "g",
    type: "EXERCISE",
    exerciseId: "e",
    exerciseName: "Bench Press",
    muscleGroup: "CHEST",
    measurementKey: null,
    measurementLabel: null,
    metric: "WEIGHT",
    targetValue: 200,
    startDate: "2026-11-01",
    deadline: null,
    createdAt: "2026-11-01",
    currentValue: 100,
    startValue: null,
    unit: "lb",
    ...over,
  });

  it("picks the unfinished goal furthest along", () => {
    const near = goal({ id: "near", currentValue: 180 });
    const far = goal({ id: "far", currentValue: 50 });
    expect(closestGoal([far, near], "2026-12-10")).toEqual({ goal: near, pct: 90 });
  });

  it("skips achieved goals and goals with no result yet", () => {
    expect(
      closestGoal(
        [goal({ id: "done", currentValue: 210 }), goal({ id: "none", currentValue: null })],
        "2026-12-10",
      ),
    ).toBeNull();
  });
});

describe("staleMeasurementDays", () => {
  const today = "2026-12-10";

  it("is null for someone who has never logged a measurement", () => {
    expect(staleMeasurementDays({}, today)).toBeNull();
    expect(staleMeasurementDays({ weight: [] }, today)).toBeNull();
  });

  it("is null while the newest entry in any category is recent", () => {
    expect(
      staleMeasurementDays({ weight: [{ date: "2026-10-01" }], waist: [{ date: "2026-11-27" }] }, today),
    ).toBeNull();
  });

  it("counts days since the newest entry once it is two weeks old", () => {
    expect(staleMeasurementDays({ weight: [{ date: "2026-11-26" }] }, today)).toBe(14);
    expect(
      staleMeasurementDays({ weight: [{ date: "2026-10-01" }, { date: "2026-11-10" }] }, today),
    ).toBe(30);
  });
});
