import { describe, expect, it } from "vitest";
import { loadBar, platesText, usesBarbell } from "@/lib/plates";

describe("loadBar", () => {
  it("loads the heaviest plates first", () => {
    expect(loadBar(170)).toEqual({ plates: [45, 10, 5, 2.5], short: 0 });
    expect(loadBar(225)).toEqual({ plates: [45, 45], short: 0 });
  });

  it("rounds down and says how much is missing", () => {
    expect(loadBar(171)).toEqual({ plates: [45, 10, 5, 2.5], short: 1 });
    expect(loadBar(174.5)).toEqual({ plates: [45, 10, 5, 2.5], short: 4.5 });
  });

  it("uses the user's own bar", () => {
    expect(loadBar(85, 35)).toEqual({ plates: [25], short: 0 });
  });

  it("handles the bare bar and less than the bar", () => {
    expect(loadBar(45)).toEqual({ plates: [], short: 0 });
    expect(loadBar(40)).toBeNull();
    expect(loadBar(0)).toBeNull();
  });
});

describe("platesText", () => {
  it("groups repeated plates", () => {
    expect(platesText([45, 45, 10, 2.5])).toBe("2 × 45 + 10 + 2.5");
    expect(platesText([])).toBe("");
  });
});

describe("usesBarbell", () => {
  it.each(["Barbell Bench Press", "Front Barbell Squat", "Deadlift", "Overhead Press"])(
    "includes %s",
    (name) => expect(usesBarbell(name)).toBe(true),
  );
  it.each([
    "Dumbbell Bench Press",
    "Smith Machine Squat",
    "Single Leg Deadlift",
    "Stiff-Legged Dumbbell Deadlifts",
    "T-Bar Row",
    "EZ Bar Preacher Curl",
    "Leg Press",
  ])("leaves out %s", (name) => expect(usesBarbell(name)).toBe(false));
});
