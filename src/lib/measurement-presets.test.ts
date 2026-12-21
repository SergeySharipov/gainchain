import { describe, expect, it } from "vitest";
import { lengthUnitInUse, MEASUREMENT_PRESETS, presetUnit, unusedPresets } from "./measurement-presets";

const preset = (key: string) => MEASUREMENT_PRESETS.find((p) => p.key === key)!;

describe("presetUnit", () => {
  it("follows the chosen units, and body fat is always a percentage", () => {
    const units = { weight: "kg", length: "in" } as const;
    expect(presetUnit(preset("weight"), units)).toBe("kg");
    expect(presetUnit(preset("waist"), units)).toBe("in");
    expect(presetUnit(preset("body_fat"), units)).toBe("%");
  });
});

describe("lengthUnitInUse", () => {
  it("picks the unit the categories use, or cm when none has a length", () => {
    expect(lengthUnitInUse([{ unit: "lb" }, { unit: "in" }])).toBe("in");
    expect(lengthUnitInUse([{ unit: "lb" }])).toBe("cm");
  });
});

describe("unusedPresets", () => {
  it("leaves out presets the user has, including ones they typed in or renamed", () => {
    const keys = unusedPresets([
      { key: "weight", label: "Morning weight" },
      { key: "hips_1700000000000", label: " hips " },
    ]).map((p) => p.key);
    expect(keys).not.toContain("weight");
    expect(keys).not.toContain("hips");
    expect(keys).toContain("waist");
  });
});
