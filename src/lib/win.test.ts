import { describe, expect, it } from "vitest";
import { isStreakMilestone, showedUpMessage, winLine } from "./win";

const base = {
  isToday: true,
  weeklyGoal: 3,
  daysThisWeek: 1,
  currentStreak: 5,
  prCount: 0,
  sets: 12,
  elapsedMs: 40 * 60 * 1000,
};

describe("winLine", () => {
  it("names the streak when today met the weekly goal", () => {
    expect(winLine({ ...base, daysThisWeek: 3, currentStreak: 12 })).toBe(
      "Goal met. 12 weeks in a row.",
    );
    expect(winLine({ ...base, daysThisWeek: 3, currentStreak: 6 })).toBe(
      "Goal met. 6 weeks in a row.",
    );
  });

  it("says the week is done when there is no streak yet", () => {
    expect(winLine({ ...base, daysThisWeek: 3, currentStreak: 0 })).toBe("Goal met. That's the week.");
  });

  it("does not claim a goal met by a past day's summary", () => {
    expect(winLine({ ...base, isToday: false, daysThisWeek: 3 })).toBe("Showed up. That counts.");
  });

  it("falls to PRs, then short sessions, then showing up", () => {
    expect(winLine({ ...base, prCount: 1 })).toBe("New PR today.");
    expect(winLine({ ...base, prCount: 2 })).toBe("2 new PRs today.");
    expect(winLine({ ...base, elapsedMs: 6 * 60 * 1000 })).toBe("Short session, still counts.");
    expect(winLine(base)).toBe("Showed up. That counts.");
  });

  it("judges a session by sets when it is not timed", () => {
    expect(winLine({ ...base, elapsedMs: null, sets: 3 })).toBe("Short session, still counts.");
    expect(winLine({ ...base, elapsedMs: null, sets: 12 })).toBe("Showed up. That counts.");
  });

  it("works without a weekly goal", () => {
    expect(winLine({ ...base, weeklyGoal: null, daysThisWeek: 0 })).toBe("Showed up. That counts.");
  });
});

describe("isStreakMilestone", () => {
  it("is every fourth week from four", () => {
    expect([1, 3, 4, 5, 8, 12].map(isStreakMilestone)).toEqual([false, false, true, false, true, true]);
  });
});

describe("showedUpMessage", () => {
  it("stays in range at both ends of the random range", () => {
    expect(showedUpMessage(() => 0)).toBeTruthy();
    expect(showedUpMessage(() => 0.999999)).toBeTruthy();
  });
});
