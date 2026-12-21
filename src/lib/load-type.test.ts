import { describe, expect, it } from "vitest";
import { allowsStartingWeight, inferLoadType } from "./load-type";

describe("inferLoadType", () => {
  it.each([
    ["Barbell Bench Press", "TOTAL"],
    ["Smith Machine Shoulder Press", "TOTAL"],
    ["Leg Press", "TOTAL"],
    ["Cable Triceps Extension", "TOTAL"],
    ["Assisted Pull Up", "TOTAL"],
    ["Machine Triceps Dip", "TOTAL"],
    ["Rope Hammer Curl", "TOTAL"],
    ["Cable Crunch", "TOTAL"],
    ["Dumbbell Bench Press", "PER_DUMBBELL"],
    ["Hammer Dumbbell Curl", "PER_DUMBBELL"],
    ["Cross-Body Hammer Curl", "PER_DUMBBELL"],
    ["Farmer's Walk", "PER_DUMBBELL"],
    ["One Arm Dumbbell Row", "ONE_SIDE"],
    ["Dumbbell One-Arm Triceps Extension", "ONE_SIDE"],
    ["Dumbbell Concentration Curl", "ONE_SIDE"],
    ["Single-Leg Press", "ONE_SIDE"],
    ["Single Leg Deadlift", "ONE_SIDE"],
    ["Pull Up", "BODYWEIGHT"],
    ["Parallel Bar Chest Dips", "BODYWEIGHT"],
    ["Diamond Push Up", "BODYWEIGHT"],
    ["Chair Leg Raise", "BODYWEIGHT"],
    ["Hyperextension", "BODYWEIGHT"],
  ])("reads %s as %s", (name, loadType) => {
    expect(inferLoadType(name)).toBe(loadType);
  });
});

describe("allowsStartingWeight", () => {
  it("is only for a bar or machine, not dumbbells or bodyweight", () => {
    expect(allowsStartingWeight("TOTAL")).toBe(true);
    expect(allowsStartingWeight("PER_DUMBBELL")).toBe(false);
    expect(allowsStartingWeight("ONE_SIDE")).toBe(false);
    expect(allowsStartingWeight("BODYWEIGHT")).toBe(false);
  });
});
