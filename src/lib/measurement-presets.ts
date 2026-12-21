/** The bodyweight category: strength comparisons read its entries, so everyone keeps it. */
export const WEIGHT_KEY = "weight";

export const WEIGHT_UNITS = ["lb", "kg"] as const;
export const LENGTH_UNITS = ["cm", "in"] as const;
export type WeightUnit = (typeof WEIGHT_UNITS)[number];
export type LengthUnit = (typeof LENGTH_UNITS)[number];

export type MeasurementPreset = {
  key: string;
  label: string;
  kind: "weight" | "length" | "percent";
  gainDirection: "good" | "bad" | "neutral";
};

/** Measurements offered ready-made, in the order they are listed on Body. */
export const MEASUREMENT_PRESETS: readonly MeasurementPreset[] = [
  { key: WEIGHT_KEY, label: "Weight", kind: "weight", gainDirection: "neutral" },
  { key: "body_fat", label: "Body fat", kind: "percent", gainDirection: "bad" },
  { key: "biceps", label: "Biceps", kind: "length", gainDirection: "good" },
  { key: "chest", label: "Chest", kind: "length", gainDirection: "good" },
  { key: "waist", label: "Waist", kind: "length", gainDirection: "bad" },
  { key: "shoulders", label: "Shoulders", kind: "length", gainDirection: "good" },
  { key: "hips", label: "Hips", kind: "length", gainDirection: "neutral" },
  { key: "thighs", label: "Thighs", kind: "length", gainDirection: "good" },
  { key: "calves", label: "Calves", kind: "length", gainDirection: "good" },
];

export function presetUnit(
  preset: MeasurementPreset,
  units: { weight: WeightUnit; length: LengthUnit },
): string {
  return preset.kind === "percent" ? "%" : units[preset.kind];
}

/** The length unit the user's categories already use, so a suggestion matches them. */
export function lengthUnitInUse(categories: { unit: string }[]): LengthUnit {
  const units = categories.map((c) => c.unit);
  return LENGTH_UNITS.find((unit) => units.includes(unit)) ?? "cm";
}

/** The ready-made measurements the user doesn't have, by key or by a name they typed. */
export function unusedPresets(categories: { key: string; label: string }[]): MeasurementPreset[] {
  const taken = new Set(categories.flatMap((c) => [c.key, c.label.trim().toLowerCase()]));
  return MEASUREMENT_PRESETS.filter((p) => !taken.has(p.key) && !taken.has(p.label.toLowerCase()));
}
