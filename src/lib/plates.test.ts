import { describe, expect, it } from "vitest";
import { BAR_WEIGHT, platesPerSide } from "@/lib/plates";

describe("platesPerSide", () => {
  it("leaves the bar empty at or below its own weight", () => {
    expect(platesPerSide(45)).toEqual([]);
    expect(platesPerSide(20)).toEqual([]);
  });

  it("loads the heaviest plates first", () => {
    expect(platesPerSide(170)).toEqual([45, 10, 5, 2.5]);
    expect(platesPerSide(175)).toEqual([45, 10, 10]);
  });

  it("adds up to every whole-pound weight", () => {
    for (let total = BAR_WEIGHT; total <= 400; total++) {
      const side = platesPerSide(total).reduce((sum, p) => sum + p, 0);
      expect(BAR_WEIGHT + 2 * side).toBe(total);
    }
  });
});
