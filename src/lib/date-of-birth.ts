import { VALIDATION } from "@/constants";
import { isDateOnly } from "@/lib/date";

/** Whole years old on `today`; both dates YYYY-MM-DD. */
export function ageOn(dateOfBirth: string, today: string): number {
  const [by, bm, bd] = dateOfBirth.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
}

/** A real YYYY-MM-DD day for someone aged AGE_MIN to AGE_MAX on `today`. */
export function isAllowedDateOfBirth(value: unknown, today: string): value is string {
  if (!isDateOnly(value)) return false;
  const age = ageOn(value, today);
  return age >= VALIDATION.AGE_MIN && age <= VALIDATION.AGE_MAX;
}

/** The latest date of birth old enough on `today`, for the date picker's limit. */
export function latestDateOfBirth(today: string): string {
  return `${Number(today.slice(0, 4)) - VALIDATION.AGE_MIN}${today.slice(4)}`;
}

/**
 * What to save when the user is done with the date-of-birth field: a date,
 * null to clear it, or undefined for nothing. A date input reads as empty
 * both when cleared and while a part of the date is missing (`badInput`), and
 * only the first means "no date of birth".
 */
export function dateOfBirthToSave(
  value: string,
  badInput: boolean,
  saved: string | null,
  today: string,
): string | null | undefined {
  if (value === "") return badInput || saved === null ? undefined : null;
  if (value === saved || !isAllowedDateOfBirth(value, today)) return undefined;
  return value;
}
