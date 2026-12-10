import { describe, expect, it } from "vitest";
import { getMeasurementCategoryColor, MEASUREMENT_CATEGORY_COLORS } from "./colors";

describe("getMeasurementCategoryColor", () => {
  it("returns palette entries in order", () => {
    expect(getMeasurementCategoryColor(0)).toBe(MEASUREMENT_CATEGORY_COLORS[0]);
    expect(getMeasurementCategoryColor(3)).toBe(MEASUREMENT_CATEGORY_COLORS[3]);
  });

  it("wraps around once the palette runs out", () => {
    const n = MEASUREMENT_CATEGORY_COLORS.length;
    expect(getMeasurementCategoryColor(n)).toBe(MEASUREMENT_CATEGORY_COLORS[0]);
    expect(getMeasurementCategoryColor(n + 2)).toBe(MEASUREMENT_CATEGORY_COLORS[2]);
  });
});
