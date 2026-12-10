import { describe, expect, it, vi } from "vitest";
import {
  diffDateOnlyDays,
  formatDateOnly,
  localDateString,
  parseDateOnlyLocal,
  parseDateOnlyUTC,
  utcDateString,
  utcDayRange,
  utcWeekRange,
  isDateOnly,
  requestToday,
  LOCAL_DATE_HEADER,
} from "./date";

// The suite runs with TZ=America/Toronto (see test/global-setup.ts), so a late
// evening local time is already "tomorrow" in UTC.
const iso = (d: Date) => d.toISOString();

describe("localDateString / utcDateString", () => {
  it("uses the local calendar date", () => {
    expect(localDateString(new Date(2026, 11, 9, 23, 30))).toBe("2026-12-09");
  });

  it("uses the UTC calendar date", () => {
    expect(utcDateString(new Date("2026-12-10T04:30:00Z"))).toBe("2026-12-10");
  });

  it("zero-pads month and day", () => {
    expect(localDateString(new Date(2026, 0, 5, 12))).toBe("2026-01-05");
    expect(utcDateString(new Date("2026-03-04T12:00:00Z"))).toBe("2026-03-04");
  });
});

describe("parseDateOnly*", () => {
  it("parses to local noon", () => {
    const d = parseDateOnlyLocal("2026-12-09");
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 9, 12]);
  });

  it("parses to UTC midnight", () => {
    expect(iso(parseDateOnlyUTC("2026-12-09"))).toBe("2026-12-09T00:00:00.000Z");
  });

  it("round-trips through utcDateString", () => {
    expect(utcDateString(parseDateOnlyUTC("2028-02-29"))).toBe("2028-02-29");
  });
});

describe("utcDayRange", () => {
  it("spans the whole UTC day inclusively", () => {
    const { start, end } = utcDayRange("2026-12-09");
    expect(iso(start)).toBe("2026-12-09T00:00:00.000Z");
    expect(iso(end)).toBe("2026-12-09T23:59:59.999Z");
  });
});

describe("formatDateOnly", () => {
  it("formats the stored day, not a shifted one", () => {
    expect(formatDateOnly("2026-12-09", { month: "short", day: "numeric" })).toBe("Dec 9");
  });
});

describe("diffDateOnlyDays", () => {
  it("counts whole days", () => {
    expect(diffDateOnlyDays("2026-12-01", "2026-12-09")).toBe(8);
  });

  it("is negative when going backwards and zero for the same day", () => {
    expect(diffDateOnlyDays("2026-12-09", "2026-12-01")).toBe(-8);
    expect(diffDateOnlyDays("2026-12-09", "2026-12-09")).toBe(0);
  });

  it("is unaffected by the DST change on 2026-03-08", () => {
    expect(diffDateOnlyDays("2026-03-07", "2026-03-09")).toBe(2);
  });

  it("crosses month and year boundaries", () => {
    expect(diffDateOnlyDays("2026-12-31", "2027-01-01")).toBe(1);
  });
});

describe("utcWeekRange", () => {
  it("starts the week on Sunday", () => {
    // Wednesday 2026-12-09
    const { start, end } = utcWeekRange("2026-12-09");
    expect(iso(start)).toBe("2026-12-06T00:00:00.000Z");
    expect(iso(end)).toBe("2026-12-12T23:59:59.999Z");
  });

  it("keeps a Sunday in its own week", () => {
    const { start } = utcWeekRange("2026-12-06");
    expect(iso(start)).toBe("2026-12-06T00:00:00.000Z");
  });

  it("keeps a Saturday in its own week", () => {
    const { start } = utcWeekRange("2026-12-12");
    expect(iso(start)).toBe("2026-12-06T00:00:00.000Z");
  });

  it("defaults to the local day even when UTC has already rolled over", () => {
    vi.useFakeTimers();
    // Sat 2026-12-12 23:00 local is Sun 2026-12-13 04:00 UTC.
    vi.setSystemTime(new Date(2026, 11, 12, 23, 0));
    try {
      expect(iso(utcWeekRange().start)).toBe("2026-12-06T00:00:00.000Z");
    } finally {
      vi.useRealTimers();
    }
  });

  it("spans a month boundary", () => {
    // Wednesday 2026-12-30 -> week starts 2026-12-27, ends 2027-01-02
    const { start, end } = utcWeekRange("2026-12-30");
    expect(iso(start)).toBe("2026-12-27T00:00:00.000Z");
    expect(iso(end)).toBe("2027-01-02T23:59:59.999Z");
  });
});

describe("isDateOnly", () => {
  it("accepts a real YYYY-MM-DD day", () => {
    expect(isDateOnly("2026-12-09")).toBe(true);
    expect(isDateOnly("2028-02-29")).toBe(true);
  });

  it("rejects other shapes, impossible days and non-strings", () => {
    for (const value of ["2026-2-9", "2026-12-09T00:00", "2026-13-01", "2026-02-30", "", null, undefined, 20261209]) {
      expect(isDateOnly(value)).toBe(false);
    }
  });
});

describe("requestToday", () => {
  const request = (headers: Record<string, string> = {}) =>
    new Request("http://localhost/api/test", { headers });

  it("uses the date the browser sent", () => {
    expect(requestToday(request({ [LOCAL_DATE_HEADER]: "2026-12-13" }))).toBe("2026-12-13");
  });

  it("falls back to the server's local date when none or a bad one is sent", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 9, 23, 30)); // Dec 10 in UTC
    try {
      expect(requestToday(request())).toBe("2026-12-09");
      expect(requestToday(request({ [LOCAL_DATE_HEADER]: "yesterday" }))).toBe("2026-12-09");
    } finally {
      vi.useRealTimers();
    }
  });
});
