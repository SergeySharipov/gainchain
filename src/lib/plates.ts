/** Plates by weight in pounds, heaviest first, down to the half-pound ones used for small jumps. */
export const PLATES = [45, 25, 10, 5, 2.5, 1, 0.5] as const;
export type Plate = (typeof PLATES)[number];

export const BAR_WEIGHT = 45;

/** The plates on each end of a 45 lb bar that make up `total`, heaviest first. */
export function platesPerSide(total: number): Plate[] {
  let left = (total - BAR_WEIGHT) / 2;
  const plates: Plate[] = [];
  for (const plate of PLATES) {
    while (left >= plate) {
      plates.push(plate);
      left -= plate;
    }
  }
  return plates;
}
