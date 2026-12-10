import { describe, expect, it } from "vitest";
import {
  breakStatus,
  goalForWeekFrom,
  isWeeklyTarget,
  nextWeekStart,
  restDaysAllowed,
  suggestedWeeklyTarget,
  weekProgress,
  weekStartOf,
  weekStreak,
} from "./habit";

describe("suggestedWeeklyTarget", () => {
  it("defaults to 3 without history", () => {
    expect(suggestedWeeklyTarget(null)).toBe(3);
  });
  it("follows the usual gap", () => {
    expect(suggestedWeeklyTarget(1)).toBe(6);
    expect(suggestedWeeklyTarget(2)).toBe(4);
    expect(suggestedWeeklyTarget(3)).toBe(2);
    expect(suggestedWeeklyTarget(7)).toBe(1);
    expect(suggestedWeeklyTarget(20)).toBe(1);
  });
});

describe("isWeeklyTarget", () => {
  it("accepts whole days 1-7 only", () => {
    expect([0, 1, 7, 8, 2.5, "3", null].map(isWeeklyTarget)).toEqual([
      false, true, true, false, false, false, false,
    ]);
  });
});

describe("restDaysAllowed", () => {
  it("is the longest gap the weekly rhythm needs", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(restDaysAllowed)).toEqual([6, 3, 2, 1, 1, 1, 0]);
  });
});

describe("breakStatus at 3 a week", () => {
  const at = (daysSinceLast: number | null) => breakStatus(daysSinceLast, 3);
  it("knows the first workout and a trained today", () => {
    expect(at(null)).toEqual({ kind: "first" });
    expect(at(0)).toEqual({ kind: "trained-today" });
  });
  it("is fine for 1-2 rest days", () => {
    expect(at(1)).toEqual({ kind: "resting", restDays: 0, daysLeft: 2 });
    expect(at(2)).toEqual({ kind: "resting", restDays: 1, daysLeft: 1 });
    expect(at(3)).toEqual({ kind: "resting", restDays: 2, daysLeft: 0 });
  });
  it("is due on the 3rd rest day and overdue from the 4th", () => {
    expect(at(4)).toEqual({ kind: "due", restDays: 3 });
    expect(at(5)).toEqual({ kind: "overdue", restDays: 4 });
    expect(at(12)).toEqual({ kind: "overdue", restDays: 11 });
  });
});

describe("weekProgress", () => {
  // 2026-12-10 is a Thursday; its week runs Sun Dec 6 – Sat Dec 12.
  it("counts distinct days this week up to today", () => {
    expect(weekProgress(["2026-12-05", "2026-12-07", "2026-12-07", "2026-12-09"], "2026-12-10", 3)).toEqual({
      done: 2, target: 3, remaining: 1, daysLeft: 3, reachable: true,
    });
  });
  it("doesn't count today as left once trained", () => {
    expect(weekProgress(["2026-12-10"], "2026-12-10", 4)).toEqual({
      done: 1, target: 4, remaining: 3, daysLeft: 2, reachable: false,
    });
  });
});

describe("weekStreak", () => {
  const today = "2026-12-10";
  const lastWeeks = ["2026-11-23", "2026-11-25", "2026-11-30", "2026-12-02"]; // 2 each in the 2 weeks before
  it("counts consecutive met weeks before this one", () => {
    expect(weekStreak(lastWeeks, today, 2)).toBe(2);
  });
  it("adds this week once met, without needing it", () => {
    expect(weekStreak([...lastWeeks, "2026-12-07", "2026-12-08"], today, 2)).toBe(3);
    expect(weekStreak([...lastWeeks, "2026-12-07"], today, 2)).toBe(2);
  });
  it("is broken by a missed week", () => {
    expect(weekStreak(["2026-11-23", "2026-11-25"], today, 2)).toBe(0);
  });
});

describe("weekStartOf and nextWeekStart", () => {
  it("finds the Sunday of the week and the one after", () => {
    expect(weekStartOf("2026-12-10")).toBe("2026-12-06");
    expect(weekStartOf("2026-12-06")).toBe("2026-12-06");
    expect(weekStartOf("2026-12-12")).toBe("2026-12-06");
    expect(nextWeekStart("2026-12-10")).toBe("2026-12-13");
    // On a Sunday the change still waits for the next one.
    expect(nextWeekStart("2026-12-06")).toBe("2026-12-13");
    expect(nextWeekStart("2026-12-31")).toBe("2027-01-03");
  });
});

describe("goalForWeekFrom", () => {
  it("uses the profile's goal for every week without history", () => {
    expect(goalForWeekFrom([], 3)("2020-01-05")).toBe(3);
    expect(goalForWeekFrom([], null)("2026-12-06")).toBeNull();
  });

  it("applies a change from its week on and keeps the earliest goal before it", () => {
    const goal = goalForWeekFrom(
      [
        { effectiveWeek: "2026-12-06", target: 3 },
        { effectiveWeek: "2026-12-13", target: 4 },
      ],
      4,
    );
    expect(goal("2026-11-01")).toBe(3);
    expect(goal("2026-12-06")).toBe(3);
    expect(goal("2026-12-13")).toBe(4);
    expect(goal("2027-03-07")).toBe(4);
  });

  it("lets the later of two changes for the same week win", () => {
    const goal = goalForWeekFrom(
      [
        { effectiveWeek: "2026-12-13", target: 5 },
        { effectiveWeek: "2026-11-29", target: 2 },
        { effectiveWeek: "2026-12-13", target: 4 },
      ],
      4,
    );
    expect(goal("2026-12-06")).toBe(2);
    expect(goal("2026-12-13")).toBe(4);
  });
});
