/** The plates most gyms have, in pounds, heaviest first. */
export const PLATES = [45, 25, 10, 5, 2.5] as const;
export type Plate = (typeof PLATES)[number];

/** A standard bar, for when the user hasn't saved their own. */
export const STANDARD_BAR = 45;

// Straight-bar lifts whose names don't say "barbell". Smith machine, T-bar,
// landmine and EZ-bar lifts are left out: their empty weights vary.
const BARBELL_LIFTS = new Set([
  "Bent Over Row",
  "Deadlift",
  "Good Morning",
  "Overhead Press",
  "Romanian Deadlift",
  "Sumo Deadlift",
]);

export function usesBarbell(exerciseName: string): boolean {
  return /\bbarbell\b/i.test(exerciseName) || BARBELL_LIFTS.has(exerciseName);
}

export type BarLoad = {
  /** What goes on each end, heaviest first. */
  plates: Plate[];
  /** Pounds missing from the total, when these plates can't make it exactly. */
  short: number;
};

/** How to load a `bar` to `total`, rounding down to what fits; null when the bar alone is heavier. */
export function loadBar(total: number, bar: number = STANDARD_BAR): BarLoad | null {
  if (total < bar) return null;
  let perSide = (total - bar) / 2;
  const plates: Plate[] = [];
  for (const plate of PLATES) {
    while (perSide >= plate) {
      plates.push(plate);
      perSide -= plate;
    }
  }
  return { plates, short: Math.round(perSide * 2 * 100) / 100 };
}

/** "2 × 45 + 10 + 2.5" */
export function platesText(plates: Plate[]): string {
  return PLATES.map((plate) => ({ plate, count: plates.filter((p) => p === plate).length }))
    .filter(({ count }) => count > 0)
    .map(({ plate, count }) => (count > 1 ? `${count} × ${plate}` : `${plate}`))
    .join(" + ");
}
