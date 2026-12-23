import { describe, expect, it } from "vitest";
import { PLAN_LIMITS, planSetLabel, sanitizeGeneratedPlan } from "./generated-workout";

const known = [
  { id: "e1", name: "Bench Press", muscleGroup: "CHEST" },
  { id: "e2", name: "Squat", muscleGroup: "LEGS" },
];

describe("planSetLabel", () => {
  it("shows seconds for a timed exercise and leaves out a missing weight", () => {
    expect(planSetLabel({ weight: 135, reps: 8 })).toBe("135 lb × 8 reps");
    expect(planSetLabel({ weight: 0, reps: 1 })).toBe("1 rep");
    expect(planSetLabel({ weight: 0, reps: 60 }, true)).toBe("60 s");
  });
});

describe("sanitizeGeneratedPlan", () => {
  it.each([[null], ["text"], [[]], [{}], [{ exercises: "none" }], [{ workout: [] }]])(
    "returns null for a reply without an exercises list: %j",
    (reply) => {
      expect(sanitizeGeneratedPlan(reply, known)).toBeNull();
    },
  );

  it("keeps known exercises, named as in the database", () => {
    const plan = sanitizeGeneratedPlan(
      { exercises: [{ exerciseId: "e1", name: "Bench (AI)", muscleGroup: "ARMS", sets: [{ weight: 135, reps: 8 }] }] },
      known,
    );
    expect(plan).toEqual([
      { exerciseId: "e1", name: "Bench Press", muscleGroup: "CHEST", sets: [{ weight: 135, reps: 8 }] },
    ]);
  });

  it("says which exercises are timed", () => {
    const plan = sanitizeGeneratedPlan(
      { exercises: [{ exerciseId: "e3", sets: [{ weight: 0, reps: 45 }] }] },
      [{ id: "e3", name: "Plank", muscleGroup: "ABS", isTimeBased: true }],
    );
    expect(plan?.[0].isTimeBased).toBe(true);
  });

  it("turns weights marked as kg into pounds, to the nearest half", () => {
    const weights = (unit?: unknown) =>
      sanitizeGeneratedPlan(
        { exercises: [{ exerciseId: "e1", unit, sets: [25, 100, 0].map((weight) => ({ weight, reps: 5 })) }] },
        known,
      )?.[0].sets.map((s) => s.weight);
    expect(weights("kg")).toEqual([55, 220.5, 0]);
    expect(weights("KG")).toEqual([55, 220.5, 0]);
    expect(weights("lb")).toEqual([25, 100, 0]);
    expect(weights()).toEqual([25, 100, 0]);
  });

  it("drops unknown ids and entries that aren't exercise objects", () => {
    const plan = sanitizeGeneratedPlan(
      { exercises: [null, "e1", { exerciseId: 7 }, { exerciseId: "nope", sets: [] }, { exerciseId: "e2", sets: [] }] },
      known,
    );
    expect(plan?.map((e) => e.exerciseId)).toEqual(["e2"]);
  });

  it("treats missing or malformed sets as no sets, and skips non-object sets", () => {
    const plan = sanitizeGeneratedPlan(
      { exercises: [{ exerciseId: "e1" }, { exerciseId: "e2", sets: [null, 5, { weight: 100, reps: 5 }] }] },
      known,
    );
    expect(plan?.[0].sets).toEqual([]);
    expect(plan?.[1].sets).toEqual([{ weight: 100, reps: 5 }]);
  });

  it("clamps and rounds set values", () => {
    const plan = sanitizeGeneratedPlan(
      {
        exercises: [
          {
            exerciseId: "e1",
            sets: [
              { weight: -5, reps: 0 },
              { weight: 99999, reps: 9999 },
              { weight: "60", reps: 8.6 },
              { weight: "heavy", reps: "many" },
            ],
          },
        ],
      },
      known,
    );
    expect(plan?.[0].sets).toEqual([
      { weight: 0, reps: 10 },
      { weight: PLAN_LIMITS.MAX_WEIGHT, reps: PLAN_LIMITS.MAX_REPS },
      { weight: 60, reps: 9 },
      { weight: 0, reps: 10 },
    ]);
  });

  it("caps the number of exercises and sets", () => {
    const sets = Array.from({ length: 10 }, () => ({ weight: 1, reps: 1 }));
    const exercises = Array.from({ length: 12 }, () => ({ exerciseId: "e1", sets }));
    const plan = sanitizeGeneratedPlan({ exercises }, known)!;
    expect(plan).toHaveLength(PLAN_LIMITS.EXERCISES);
    expect(plan[0].sets).toHaveLength(PLAN_LIMITS.SETS);
  });
});
