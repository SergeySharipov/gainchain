/** The plates most gyms have, in pounds, heaviest first. */
export const PLATES = [45, 25, 10, 5, 2.5] as const;
export type Plate = (typeof PLATES)[number];

/** A standard bar, for when the user hasn't saved their own. */
export const STANDARD_BAR = 45;

/**
 * Where an exercise's plates go: a barbell, a Smith machine's bar, both sides
 * of a sled, or the one loaded end of a T-bar or landmine.
 */
export type PlateSetup = "barbell" | "smith" | "sled" | "one-end";

// Lifts whose names don't say how they're loaded. EZ-bar lifts are left out,
// as are machines that come both plate-loaded and with a weight stack.
const SETUPS: Record<string, PlateSetup> = {
  "Bent Over Row": "barbell",
  Deadlift: "barbell",
  "Good Morning": "barbell",
  "Overhead Press": "barbell",
  "Rack Pull": "barbell",
  "Romanian Deadlift": "barbell",
  "Sumo Deadlift": "barbell",
  "Leg Press": "sled",
  "Single-Leg Press": "sled",
  "Hack Squat": "sled",
  "T-Bar Row": "one-end",
  "Landmine Press": "one-end",
};

/** How the exercise is loaded with plates, or null when it isn't. */
export function plateSetup(exerciseName: string): PlateSetup | null {
  if (/\bbarbell\b/i.test(exerciseName)) return "barbell";
  if (/\bsmith machine\b/i.test(exerciseName)) return "smith";
  return Object.hasOwn(SETUPS, exerciseName) ? SETUPS[exerciseName] : null;
}

export type PlateLoad = {
  /** What goes on each end, heaviest first. */
  plates: Plate[];
  /** Pounds missing from the total, when these plates can't make it exactly. */
  short: number;
};

/**
 * How to load something weighing `empty` to `total` over `ends` ends, rounding
 * down to what fits; null when it's heavier empty.
 */
export function loadPlates(total: number, empty: number, ends: 1 | 2 = 2): PlateLoad | null {
  if (total < empty) return null;
  let perEnd = (total - empty) / ends;
  const plates: Plate[] = [];
  for (const plate of PLATES) {
    while (perEnd >= plate) {
      plates.push(plate);
      perEnd -= plate;
    }
  }
  return { plates, short: Math.round(perEnd * ends * 100) / 100 };
}

/** "2 × 45 + 10 + 2.5" */
export function platesText(plates: Plate[]): string {
  return PLATES.map((plate) => ({ plate, count: plates.filter((p) => p === plate).length }))
    .filter(({ count }) => count > 0)
    .map(({ plate, count }) => (count > 1 ? `${count} × ${plate}` : `${plate}`))
    .join(" + ");
}

/**
 * The guide's line of text, with the plates apart so they can stand out.
 * `savedEmpty` is the user's own bar or machine, or 0: then a barbell counts as
 * a standard one, and anything else as plates only, since those vary by gym.
 */
export function describeLoad(
  setup: PlateSetup,
  total: number,
  savedEmpty: number,
): { text: string; plates: Plate[]; short: number } {
  const barbell = setup === "barbell";
  const empty = savedEmpty > 0 ? savedEmpty : barbell ? STANDARD_BAR : 0;
  const thing = barbell || setup === "one-end" ? "bar" : setup === "smith" ? "machine" : "sled";
  const load = loadPlates(total, empty, setup === "one-end" ? 1 : 2);
  const plates = load?.plates ?? [];
  const short = load?.short ?? 0;

  if (total === 0) {
    const what = savedEmpty > 0 ? "added weight" : barbell ? "total, bar included," : "weight";
    return { text: `Enter the ${what} to see the plates`, plates, short };
  }
  if (!load) return { text: `Lighter than a ${empty} lb ${thing}`, plates, short };
  if (plates.length === 0) {
    return { text: empty > 0 ? `Just the ${empty} lb ${thing}` : "Too light for plates", plates, short };
  }
  const where =
    setup === "one-end" ? "on the end" : setup === "sled" ? "each side of the sled" : "each side";
  const text = empty > 0
    ? `${empty} lb ${thing}, ${setup === "sled" ? "each side" : where}:`
    : `${where[0].toUpperCase()}${where.slice(1)}:`;
  return { text, plates, short };
}
