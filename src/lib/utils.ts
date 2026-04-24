import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Returns local date as "YYYY-MM-DD" (not UTC) */
export function localDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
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
