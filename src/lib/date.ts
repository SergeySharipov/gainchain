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

export function utcWeekRange(date: Date = new Date()): { start: Date; end: Date } {
  const current = parseDateOnlyUTC(localDateString(date));
  const start = new Date(current);
  start.setUTCDate(current.getUTCDate() - date.getDay());

  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);
  end.setUTCHours(23, 59, 59, 999);

  return { start, end };
}

export function utcMonthRange(year: number, month: number): { start: Date; end: Date } {
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  return { start, end };
}

/**
 * Month-to-date ranges for a fair month-over-month comparison: this month from
 * day 1 through today, and last month from day 1 through the same day-of-month
 * (clamped to last month's length).
 */
export function utcMonthToDateRanges(date: Date = new Date()): {
  thisMonth: { start: Date; end: Date };
  lastMonth: { start: Date; end: Date };
} {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();
  const lastMonthLength = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    thisMonth: {
      start: new Date(Date.UTC(year, month, 1)),
      end: new Date(Date.UTC(year, month, day, 23, 59, 59, 999)),
    },
    lastMonth: {
      start: new Date(Date.UTC(year, month - 1, 1)),
      end: new Date(Date.UTC(year, month - 1, Math.min(day, lastMonthLength), 23, 59, 59, 999)),
    },
  };
}

export function utcMonthRangeFromDate(
  date: Date = new Date(),
  monthOffset = 0,
): { start: Date; end: Date } {
  const shifted = new Date(date.getFullYear(), date.getMonth() + monthOffset, 1);
  return utcMonthRange(shifted.getFullYear(), shifted.getMonth() + 1);
}
