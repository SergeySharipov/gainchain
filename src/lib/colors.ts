export const MEASUREMENT_CATEGORY_COLORS = [
  "#00e5ff", // cyan
  "#0a9dfb", // blue
  "#a046ef", // purple
  "#eca00c", // orange
  "#6e7bff", // indigo
  "#ffd60a", // yellow
  "#ff5ca8", // pink
  "#9b9a9d", // grey
] as const;

export function getMeasurementCategoryColor(index: number) {
  return MEASUREMENT_CATEGORY_COLORS[
    index % MEASUREMENT_CATEGORY_COLORS.length
  ];
}
