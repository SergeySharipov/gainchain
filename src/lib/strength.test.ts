import { describe, expect, it } from "vitest";
import { estimateOneRepMax, findWeightPRs, type WeightedSet } from "./strength";

describe("estimateOneRepMax (Epley)", () => {
  it("returns the weight itself for a single", () => {
    expect(estimateOneRepMax(225, 1)).toBe(225);
  });

  it("scales by 1 + reps/30", () => {
    expect(estimateOneRepMax(225, 10)).toBe(300);
  });

  it("rounds to two decimals", () => {
    expect(estimateOneRepMax(100, 5)).toBe(116.67);
  });

  it("handles decimal weights", () => {
    expect(estimateOneRepMax(2.5, 12)).toBe(3.5);
  });

  it("is zero for zero weight", () => {
    expect(estimateOneRepMax(0, 8)).toBe(0);
  });
});

const set = (
  exerciseId: string,
  weight: number,
  dateKey: string,
): WeightedSet => ({ exerciseId, exerciseName: exerciseId.toUpperCase(), weight, dateKey });

describe("findWeightPRs", () => {
  it("returns nothing for no sets", () => {
    expect(findWeightPRs([])).toEqual([]);
  });

  it("treats the first logged day as a baseline, not a PR", () => {
    expect(findWeightPRs([set("squat", 100, "2026-12-01")])).toEqual([]);
  });

  it("flags a later day that beats the previous best", () => {
    const prs = findWeightPRs([set("squat", 100, "2026-12-01"), set("squat", 105, "2026-12-03")]);
    expect(prs).toEqual([
      {
        exerciseId: "squat",
        exerciseName: "SQUAT",
        weight: 105,
        previousWeight: 100,
        dateKey: "2026-12-03",
      },
    ]);
  });

  it("does not flag a tie or a lighter day", () => {
    const prs = findWeightPRs([
      set("squat", 100, "2026-12-01"),
      set("squat", 100, "2026-12-03"),
      set("squat", 90, "2026-12-05"),
    ]);
    expect(prs).toEqual([]);
  });

  it("measures against the all-time best, not the previous session", () => {
    const prs = findWeightPRs([
      set("squat", 100, "2026-12-01"),
      set("squat", 80, "2026-12-03"),
      set("squat", 95, "2026-12-05"),
      set("squat", 110, "2026-12-07"),
    ]);
    expect(prs.map((p) => [p.dateKey, p.weight, p.previousWeight])).toEqual([
      ["2026-12-07", 110, 100],
    ]);
  });

  it("collapses a warm-up ramp into one PR using the day's heaviest set", () => {
    const prs = findWeightPRs([
      set("bench", 60, "2026-12-01"),
      set("bench", 40, "2026-12-03"),
      set("bench", 60, "2026-12-03"),
      set("bench", 70, "2026-12-03"),
    ]);
    expect(prs).toHaveLength(1);
    expect(prs[0]).toMatchObject({ weight: 70, previousWeight: 60, dateKey: "2026-12-03" });
  });

  it("keeps the heaviest set of a day even when it is logged first", () => {
    const prs = findWeightPRs([
      set("bench", 60, "2026-12-01"),
      set("bench", 70, "2026-12-03"),
      set("bench", 40, "2026-12-03"),
    ]);
    expect(prs[0]).toMatchObject({ weight: 70 });
  });

  it("tracks each exercise independently", () => {
    const prs = findWeightPRs([
      set("squat", 100, "2026-12-01"),
      set("bench", 60, "2026-12-01"),
      set("bench", 65, "2026-12-03"),
      set("squat", 100, "2026-12-03"),
    ]);
    expect(prs.map((p) => p.exerciseId)).toEqual(["bench"]);
  });

  it("reports every successive PR", () => {
    const prs = findWeightPRs([
      set("squat", 100, "2026-12-01"),
      set("squat", 102.5, "2026-12-03"),
      set("squat", 105, "2026-12-05"),
    ]);
    expect(prs.map((p) => [p.weight, p.previousWeight])).toEqual([
      [102.5, 100],
      [105, 102.5],
    ]);
  });
});
