export const MEASUREMENT_CATEGORY_COLORS = [
  "#4fcb12", // green
  "#0a9dfb", // blue
  "#a046ef", // purple
  "#ff9f0a", // orange
  "#ff5a4e", // red
  "#ffd60a", // yellow
  "#ff5ca8", // pink
  "#2ad1c9", // teal
] as const;

export function getMeasurementCategoryColor(index: number) {
  return MEASUREMENT_CATEGORY_COLORS[
    index % MEASUREMENT_CATEGORY_COLORS.length
  ];
}
