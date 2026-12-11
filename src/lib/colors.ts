export const MEASUREMENT_CATEGORY_COLORS = [
  "#eca00c", // orange
  "#0a9dfb", // blue
  "#a046ef", // purple
  "#2ad1c9", // teal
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
