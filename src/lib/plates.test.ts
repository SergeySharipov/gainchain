import { describe, expect, it } from "vitest";
import { describeLoad, loadPlates, platesText, plateSetup, type PlateSetup } from "@/lib/plates";

describe("loadPlates", () => {
  it("loads the heaviest plates first", () => {
    expect(loadPlates(170, 45)).toEqual({ plates: [45, 10, 5, 2.5], short: 0 });
    expect(loadPlates(225, 45)).toEqual({ plates: [45, 45], short: 0 });
  });

  it("rounds down and says how much is missing", () => {
    expect(loadPlates(171, 45)).toEqual({ plates: [45, 10, 5, 2.5], short: 1 });
    expect(loadPlates(174.5, 45)).toEqual({ plates: [45, 10, 5, 2.5], short: 4.5 });
  });

  it("uses the user's own bar", () => {
    expect(loadPlates(85, 35)).toEqual({ plates: [25], short: 0 });
  });

  it("puts everything on one end", () => {
    expect(loadPlates(115, 0, 1)).toEqual({ plates: [45, 45, 25], short: 0 });
  });

  it("handles the bare bar and less than the bar", () => {
    expect(loadPlates(45, 45)).toEqual({ plates: [], short: 0 });
    expect(loadPlates(40, 45)).toBeNull();
    expect(loadPlates(0, 45)).toBeNull();
  });
});

describe("platesText", () => {
  it("groups repeated plates", () => {
    expect(platesText([45, 45, 10, 2.5])).toBe("2 × 45 + 10 + 2.5");
    expect(platesText([])).toBe("");
  });
});

describe("plateSetup", () => {
  it.each<[string, PlateSetup | null]>([
    ["Barbell Bench Press", "barbell"],
    ["Front Barbell Squat", "barbell"],
    ["Deadlift", "barbell"],
    ["Rack Pull", "barbell"],
    ["Smith Machine Shoulder Press", "smith"],
    ["Leg Press", "sled"],
    ["Single-Leg Press", "sled"],
    ["Hack Squat", "sled"],
    ["T-Bar Row", "one-end"],
    ["Landmine Press", "one-end"],
    ["Dumbbell Bench Press", null],
    ["Stiff-Legged Dumbbell Deadlifts", null],
    ["Single Leg Deadlift", null],
    ["EZ Bar Preacher Curl", null],
    ["Leg Extension", null],
    ["Seated Calf Raise", null],
  ])("%s: %s", (name, setup) => expect(plateSetup(name)).toBe(setup));
});

describe("describeLoad", () => {
  const line = (...args: Parameters<typeof describeLoad>) => {
    const { text, plates, short } = describeLoad(...args);
    return [text, platesText(plates), short > 0 && `(${short} lb short)`].filter(Boolean).join(" ");
  };

  it.each<[PlateSetup, number, number, string]>([
    ["barbell", 135, 0, "45 lb bar, each side: 45"],
    ["barbell", 85, 35, "35 lb bar, each side: 25"],
    ["barbell", 171, 0, "45 lb bar, each side: 45 + 10 + 5 + 2.5 (1 lb short)"],
    ["barbell", 45, 0, "Just the 45 lb bar"],
    ["barbell", 40, 0, "Lighter than a 45 lb bar"],
    ["barbell", 0, 0, "Enter the total, bar included, to see the plates"],
    ["barbell", 0, 35, "Enter the added weight to see the plates"],
    ["smith", 90, 0, "Each side: 45"],
    ["smith", 110, 20, "20 lb machine, each side: 45"],
    ["sled", 225, 0, "Each side of the sled: 2 × 45 + 2 × 10 + 2.5"],
    ["sled", 200, 110, "110 lb sled, each side: 45"],
    ["one-end", 115, 0, "On the end: 2 × 45 + 25"],
    ["one-end", 90, 45, "45 lb bar, on the end: 45"],
    ["smith", 0, 0, "Enter the weight to see the plates"],
    ["smith", 4, 0, "Too light for plates (4 lb short)"],
  ])("%s, %d lb, %d lb empty: %s", (setup, total, empty, expected) =>
    expect(line(setup, total, empty)).toBe(expected),
  );
});
