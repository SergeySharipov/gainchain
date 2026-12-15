import { describe, expect, it } from "vitest";
import {
  bestRecentSet,
  compareStrength,
  LB_PER_KG,
  percentileOf,
  toKg,
  type StrengthNorms,
} from "./strength-comparison";
import { ageBand, groupKey, liftEquivalentFor, weightClass } from "./strength-groups";
import realNorms from "./strength-norms.json";

describe("ageBand", () => {
  it("puts ages in five-year bands from 20, with 16-19 below and 70+ open", () => {
    expect(ageBand(15)).toBeNull();
    expect(ageBand(16)).toEqual({ from: 16, to: 19 });
    expect(ageBand(19)).toEqual({ from: 16, to: 19 });
    expect(ageBand(20)).toEqual({ from: 20, to: 24 });
    expect(ageBand(34)).toEqual({ from: 30, to: 34 });
    expect(ageBand(35)).toEqual({ from: 35, to: 39 });
    expect(ageBand(84)).toEqual({ from: 70, to: null });
  });
});

describe("weightClass", () => {
  it("includes a class's upper limit and excludes the one below", () => {
    expect(weightClass("MALE", 74)).toEqual({ fromKg: 66, toKg: 74 });
    expect(weightClass("MALE", 74.01)).toEqual({ fromKg: 74, toKg: 83 });
  });

  it("puts the lightest in the first class and the heaviest in the open top class", () => {
    expect(weightClass("FEMALE", 40)).toEqual({ fromKg: 0, toKg: 47 });
    expect(weightClass("MALE", 140)).toEqual({ fromKg: 120, toKg: null });
    expect(groupKey("bench", "MALE", { from: 30, to: 34 }, { fromKg: 120, toKg: null })).toBe(
      "bench|MALE|30|120+",
    );
  });
});

describe("liftEquivalentFor", () => {
  it("compares competition lifts directly", () => {
    expect(liftEquivalentFor("Barbell Squat")).toEqual({ lift: "squat" });
    expect(liftEquivalentFor("Barbell Bench Press")).toEqual({ lift: "bench" });
    expect(liftEquivalentFor("Deadlift")).toEqual({ lift: "deadlift" });
    expect(liftEquivalentFor("Sumo Deadlift")).toEqual({ lift: "deadlift" });
  });

  it("compares other weighted exercises through a ratio to one", () => {
    expect(liftEquivalentFor("Front Barbell Squat")).toEqual({ lift: "squat", ratio: 0.85 });
    expect(liftEquivalentFor("Dumbbell Bench Press")).toEqual({ lift: "bench", ratio: 0.37 });
  });

  it("leaves out exercises whose logged weight isn't comparable", () => {
    for (const name of ["Assisted Pull Up", "Pull Up", "Cable Curl", "Leg Extension", "Plank", "Standing Calf Raise"]) {
      expect(liftEquivalentFor(name)).toBeNull();
    }
  });
});

describe("toKg", () => {
  it("converts lb and keeps kg, ignoring case, spaces and a trailing dot", () => {
    expect(toKg(80, "kg")).toBe(80);
    expect(toKg(80, "Kilograms")).toBe(80);
    expect(toKg(176.37, " LB ")).toBeCloseTo(80, 1);
    expect(toKg(176.37, "lbs.")).toBeCloseTo(80, 1);
    expect(toKg(176.37, "pounds")).toBeCloseTo(80, 1);
  });

  it("is null for a unit that isn't a weight", () => {
    expect(toKg(80, "cm")).toBeNull();
  });
});

describe("bestRecentSet", () => {
  const today = "2026-12-15";

  it("picks the best estimated 1RM from sets of 15 reps or fewer", () => {
    expect(
      bestRecentSet(
        [
          { weight: 185, reps: 5, date: "2026-12-01" },
          { weight: 195, reps: 2, date: "2026-12-08" },
          { weight: 135, reps: 16, date: "2026-12-10" },
        ],
        today,
      ),
    ).toEqual({ weight: 185, reps: 5, date: "2026-12-01", oneRepMax: 215.83 });
  });

  it("ignores sets older than 90 days, from the future, or without weight", () => {
    expect(
      bestRecentSet(
        [
          { weight: 300, reps: 1, date: "2026-09-15" },
          { weight: 300, reps: 1, date: "2026-12-16" },
          { weight: 0, reps: 10, date: "2026-12-10" },
        ],
        today,
      ),
    ).toBeNull();
    expect(bestRecentSet([{ weight: 200, reps: 1, date: "2026-09-16" }], today)?.weight).toBe(200);
  });
});

describe("percentileOf", () => {
  const percentiles = [1, 50, 99];
  const values = [50, 100, 200];

  it("interpolates between stored points", () => {
    expect(percentileOf(100, percentiles, values)).toBe(50);
    expect(percentileOf(75, percentiles, values)).toBe(26);
    expect(percentileOf(150, percentiles, values)).toBe(75);
  });

  it("stays within 1-99 beyond the extremes", () => {
    expect(percentileOf(10, percentiles, values)).toBe(1);
    expect(percentileOf(500, percentiles, values)).toBe(99);
  });

  it("handles points that repeat a value", () => {
    expect(percentileOf(100, [1, 25, 50, 99], [50, 100, 100, 200])).toBe(50);
  });
});

describe("compareStrength", () => {
  const norms: StrengthNorms = {
    source: "OpenPowerlifting",
    datasetDate: "2026-12-12",
    population: "Raw competition results",
    percentiles: [1, 50, 99],
    groups: { "bench|MALE|30|83": { n: 4210, kg: [60, 100, 160] } },
  };
  const input = {
    equivalent: { lift: "bench" as const },
    sex: "MALE" as const,
    dateOfBirth: "1994-06-01",
    bodyweight: { value: 176, unit: "lb", date: "2026-12-01" },
    sets: [{ weight: 100 * LB_PER_KG, reps: 1, date: "2026-12-10" }],
    today: "2026-12-15",
  };

  it("places the best recent set in the lifter's group", () => {
    const result = compareStrength(input, norms);
    expect(result).toMatchObject({
      status: "ok",
      lift: "bench",
      estimated: false,
      percentile: 50,
      age: 32,
      fromSet: { reps: 1, date: "2026-12-10" },
      bodyweight: input.bodyweight,
      group: { ageBand: { from: 30, to: 34 }, weightClass: { fromKg: 74, toKg: 83 }, n: 4210 },
      source: { datasetDate: "2026-12-12" },
    });
  });

  it("estimates through a ratio, rounding the percentile to 5", () => {
    // 37 kg per dumbbell at 0.37 stands for a 100 kg bench: the 50th; 33 kg, a 89.2 kg bench: the 37th.
    const dumbbell = (kg: number) => ({
      ...input,
      equivalent: { lift: "bench" as const, ratio: 0.37 },
      sets: [{ weight: kg * LB_PER_KG, reps: 1, date: "2026-12-10" }],
    });
    const result = compareStrength(dumbbell(37), norms);
    expect(result).toMatchObject({ status: "ok", estimated: true, percentile: 50 });
    if (result.status === "ok") expect(result.liftOneRepMax).toBeCloseTo(100 * LB_PER_KG, 0);
    expect(compareStrength(dumbbell(33), norms)).toMatchObject({ percentile: 35 });
  });

  it("asks for whatever profile fields are missing first", () => {
    expect(compareStrength({ ...input, sex: null, dateOfBirth: null, bodyweight: null }, norms)).toEqual({
      status: "needs-profile",
      missing: ["sex", "dateOfBirth"],
    });
  });

  it("needs a bodyweight, and says when its unit isn't kg or lb", () => {
    expect(compareStrength({ ...input, bodyweight: null }, norms).status).toBe("needs-bodyweight");
    expect(
      compareStrength({ ...input, bodyweight: { value: 12, unit: "stone", date: "2026-12-01" } }, norms),
    ).toEqual({ status: "unknown-weight-unit", unit: "stone" });
  });

  it("says a lifter under 16 can't be compared before asking for a bodyweight", () => {
    expect(compareStrength({ ...input, dateOfBirth: "2012-01-01", bodyweight: null }, norms).status).toBe(
      "too-young",
    );
  });

  it("says when there's no recent set, the lifter is under 16, or the group is too small", () => {
    expect(compareStrength({ ...input, sets: [] }, norms).status).toBe("no-recent-sets");
    expect(compareStrength({ ...input, dateOfBirth: "2012-01-01" }, norms).status).toBe("too-young");
    expect(compareStrength({ ...input, equivalent: { lift: "squat" } }, norms)).toEqual({
      status: "small-group",
      group: { ageBand: { from: 30, to: 34 }, weightClass: { fromKg: 74, toKg: 83 } },
    });
  });
});

describe("strength-norms.json", () => {
  const norms = realNorms as StrengthNorms;

  it("has a value for every percentile, never decreasing, in groups of 200+", () => {
    for (const group of Object.values(norms.groups)) {
      expect(group.n).toBeGreaterThanOrEqual(200);
      expect(group.kg).toHaveLength(norms.percentiles.length);
      expect(group.kg).toEqual([...group.kg].sort((a, b) => a - b));
    }
  });

  it("covers the common groups for every lift", () => {
    for (const lift of ["squat", "bench", "deadlift"]) {
      expect(norms.groups[`${lift}|MALE|30|83`]).toBeDefined();
      expect(norms.groups[`${lift}|FEMALE|30|63`]).toBeDefined();
    }
  });
});
