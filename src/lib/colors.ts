export const MEASUREMENT_CATEGORY_COLORS = [
  "#60a5fa", // blue
  "#f87171", // red
  "#34d399", // green
  "#facc15", // yellow
  "#a78bfa", // violet
  "#fb923c", // orange
  "#f472b6", // pink
  "#00e5ff", // cyan
] as const;

export function getMeasurementCategoryColor(index: number) {
  return MEASUREMENT_CATEGORY_COLORS[
    index % MEASUREMENT_CATEGORY_COLORS.length
  ];
}
