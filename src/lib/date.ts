/** Returns local date as "YYYY-MM-DD" (not UTC). */
export function localDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Parse a YYYY-MM-DD date-only value into local noon for display math. */
export function parseDateOnlyLocal(dateOnly: string): Date {
  const [year, month, day] = dateOnly.split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

/** Parse a YYYY-MM-DD date-only value into UTC midnight. */
export function parseDateOnlyUTC(dateOnly: string): Date {
  const [year, month, day] = dateOnly.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/** Return YYYY-MM-DD using UTC calendar date fields. */
export function utcDateString(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Build inclusive UTC start/end range for a YYYY-MM-DD day. */
export function utcDayRange(dateOnly: string): { start: Date; end: Date } {
  const start = parseDateOnlyUTC(dateOnly);
  const end = new Date(start);
  end.setUTCHours(23, 59, 59, 999);
  return { start, end };
}

export function formatDateOnly(
  dateOnly: string,
  options: Intl.DateTimeFormatOptions,
  locale = "en-US",
): string {
  return parseDateOnlyLocal(dateOnly).toLocaleDateString(locale, options);
}

export function diffDateOnlyDays(fromDateOnly: string, toDateOnly: string): number {
  return Math.round(
    (parseDateOnlyUTC(toDateOnly).getTime() - parseDateOnlyUTC(fromDateOnly).getTime()) /
      86_400_000,
  );
}

/** Sunday-to-Saturday week containing the YYYY-MM-DD day, as an inclusive UTC range. */
export function utcWeekRange(dateOnly: string = localDateString()): { start: Date; end: Date } {
  const start = parseDateOnlyUTC(dateOnly);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());

  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);
  end.setUTCHours(23, 59, 59, 999);

  return { start, end };
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Whether `value` is a real calendar day written as YYYY-MM-DD. */
export function isDateOnly(value: unknown): value is string {
  return (
    typeof value === "string" &&
    DATE_ONLY.test(value) &&
    utcDateString(parseDateOnlyUTC(value)) === value
  );
}

/** Header the browser sends with its own local date (see apiFetch). */
export const LOCAL_DATE_HEADER = "x-local-date";

/**
 * The user's "today" as YYYY-MM-DD. The server's clock can be on another day
 * than the user (it runs in UTC), so this uses the date the browser sent and
 * falls back to the server's local date only when none came.
 */
export function requestToday(req: Request): string {
  const sent = req.headers.get(LOCAL_DATE_HEADER);
  return isDateOnly(sent) ? sent : localDateString();
}
