import { describe, expect, it } from "vitest";
import {
  breakStatus,
  finishedWeeks,
  goalForWeekFrom,
  goalWeeksBetween,
  isWeeklyTarget,
  nextWorkoutBy,
  nextWeekStart,
  pauseStatus,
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
  it("pauses the first missed week of a month instead of breaking", () => {
    // Nov 22 met, Nov 29 missed: November's pause covers it.
    expect(weekStreak(["2026-11-23", "2026-11-25"], today, 2)).toBe(1);
  });
  it("is broken by a second missed week in the same month", () => {
    // Nov 1 met, Nov 8 missed (paused), Nov 15 met, Nov 22 missed: November's second miss.
    const dates = ["2026-11-02", "2026-11-04", "2026-11-16", "2026-11-18"];
    expect(weekStreak(dates, "2026-12-01", 2)).toBe(0);
    // With Nov 8 met instead, Nov 22 gets the pause.
    expect(weekStreak([...dates, "2026-11-09", "2026-11-10"], "2026-12-01", 2)).toBe(3);
  });
  it("pauses one week in each month", () => {
    // Nov 22 met, Nov 29 missed (November's pause), Dec 6 missed (December's), Dec 13 met.
    const dates = ["2026-11-23", "2026-11-25", "2026-12-14", "2026-12-15"];
    expect(weekStreak(dates, "2026-12-21", 2)).toBe(2);
  });
  it("keeps a missed current week from breaking it", () => {
    expect(weekStreak(lastWeeks, "2026-12-12", 2)).toBe(2);
  });
  it("follows the goal each week had", () => {
    // 2 a week through Nov 29, 3 from Dec 6: the 2-day weeks still count.
    const goal = goalForWeekFrom([{ effectiveWeek: "2026-11-01", target: 2 }, { effectiveWeek: "2026-12-06", target: 3 }], 3);
    expect(weekStreak([...lastWeeks, "2026-12-07", "2026-12-08"], today, goal)).toBe(2);
    expect(weekStreak([...lastWeeks, "2026-12-07", "2026-12-08", "2026-12-09"], today, goal)).toBe(3);
  });
});

describe("finishedWeeks", () => {
  it("rates each week from the first gym day up to last week, oldest first", () => {
    const weeks = finishedWeeks(["2026-11-17", "2026-11-18", "2026-12-01", "2026-12-08"], "2026-12-10", 2);
    expect(weeks).toEqual([
      { weekStart: "2026-11-15", gymDays: 2, goal: 2, result: "met" },
      { weekStart: "2026-11-22", gymDays: 0, goal: 2, result: "paused" },
      { weekStart: "2026-11-29", gymDays: 1, goal: 2, result: "missed" },
    ]);
  });
  it("is empty without gym days and misses every week without a goal", () => {
    expect(finishedWeeks([], "2026-12-10", 3)).toEqual([]);
    expect(finishedWeeks(["2026-11-30"], "2026-12-10", () => null).map((w) => w.result)).toEqual(["missed"]);
  });
  it("ignores days after today", () => {
    expect(finishedWeeks(["2026-12-20"], "2026-12-10", 1)).toEqual([]);
  });
});

describe("pauseStatus", () => {
  it("reports the latest pause and whether this week's month used one", () => {
    const weeks = finishedWeeks(["2026-11-17", "2026-11-18", "2026-12-01", "2026-12-08"], "2026-12-10", 2);
    // This week starts Dec 6: December's pause is still free.
    expect(pauseStatus(weeks, "2026-12-10")).toEqual({ pauseUsedThisMonth: false, lastPausedWeek: "2026-11-22" });
    // A week starting Nov 29 counts toward November, whose pause is gone.
    expect(pauseStatus(weeks, "2026-12-02")).toEqual({ pauseUsedThisMonth: true, lastPausedWeek: "2026-11-22" });
    expect(pauseStatus([], "2026-12-10")).toEqual({ pauseUsedThisMonth: false, lastPausedWeek: null });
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

describe("goalWeeksBetween", () => {
  const dates = ["2026-11-16", "2026-11-17", "2026-11-23", "2026-12-07", "2026-12-08"];
  it("counts the weeks in range on goal, this one once met", () => {
    // Weeks 11-15 (2), 11-22 (1), 11-29 (0), 12-06 (2 so far).
    expect(goalWeeksBetween(dates, "2026-12-10", 2, "2026-11-15", "2026-12-06")).toBe(2);
    expect(goalWeeksBetween(dates, "2026-12-10", 2, "2026-11-22", "2026-11-29")).toBe(0);
  });
  it("judges each week by its own goal and ignores days after today", () => {
    const goal = goalForWeekFrom([{ effectiveWeek: "2026-11-22", target: 1 }, { effectiveWeek: "2026-11-29", target: 2 }], 2);
    expect(goalWeeksBetween(dates, "2026-12-07", goal, "2026-11-15", "2026-12-06")).toBe(2);
  });
});

describe("nextWorkoutBy", () => {
  it("allows the longest gap of the rhythm", () => {
    // 3 a week allows 2 rest days: Monday -> Thursday.
    expect(nextWorkoutBy("2026-12-07", 3)).toBe("2026-12-10");
    expect(nextWorkoutBy("2026-12-07", 7)).toBe("2026-12-08");
    expect(nextWorkoutBy("2026-12-07", 1)).toBe("2026-12-14");
  });
});
