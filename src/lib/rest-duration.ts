/** Ready-made rest lengths in seconds; 0 turns the timer off. */
const REST_DURATIONS = [0, 60, 90, 120, 180];
export const DEFAULT_REST_DURATION = 90;
const MIN_REST = 15;
const MAX_REST = 60 * 60;

/** The saved rest length, or the default when none, or nothing usable, is saved. */
export function parseRestDuration(saved: string | null): number {
  if (!saved) return DEFAULT_REST_DURATION;
  const sec = Number(saved);
  const valid = sec === 0 || (Number.isInteger(sec) && sec >= MIN_REST && sec <= MAX_REST);
  return valid ? sec : DEFAULT_REST_DURATION;
}

/** The lengths to pick from, with the user's own among them when it isn't ready-made. */
export function restDurationChoices(current = DEFAULT_REST_DURATION): number[] {
  return [...new Set([...REST_DURATIONS, current])].sort((a, b) => a - b);
}

/**
 * The length for the next rests after the running one is adjusted. It stays
 * as it was when the change ends the rest, which is a skip rather than a
 * shorter rest, and when the running rest isn't of the chosen length: extra
 * time added after zero, or a length picked while resting.
 */
export function adjustedRestDuration({
  duration,
  total,
  remainingMs,
  deltaSec,
}: {
  duration: number;
  total: number;
  remainingMs: number;
  deltaSec: number;
}): number {
  if (total !== duration || remainingMs + deltaSec * 1000 <= 0) return duration;
  return Math.min(MAX_REST, Math.max(MIN_REST, duration + deltaSec));
}
