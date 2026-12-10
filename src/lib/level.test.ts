import { describe, expect, it } from "vitest";
import { goalForWeekFrom } from "./habit";
import { levelFromXp, MAX_LEVEL, totalXp, xpForLevel } from "./level";

describe("xpForLevel", () => {
  it("follows 8 × (level − 1)^1.5, rounded", () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(8);
    expect(xpForLevel(10)).toBe(216);
    expect(xpForLevel(100)).toBe(7880);
  });
  it("rises with every level", () => {
    for (let n = 1; n < MAX_LEVEL; n++) expect(xpForLevel(n + 1)).toBeGreaterThan(xpForLevel(n));
  });
});

describe("levelFromXp", () => {
  it("starts at level 1", () => {
    expect(levelFromXp(0)).toEqual({ level: 1, xpIntoLevel: 0, xpForNextLevel: 8 });
    expect(levelFromXp(7)).toEqual({ level: 1, xpIntoLevel: 7, xpForNextLevel: 8 });
  });
  it("reaches a level exactly at its threshold", () => {
    expect(levelFromXp(8)).toEqual({ level: 2, xpIntoLevel: 0, xpForNextLevel: 15 });
    expect(levelFromXp(215).level).toBe(9);
    expect(levelFromXp(216)).toEqual({ level: 10, xpIntoLevel: 0, xpForNextLevel: xpForLevel(11) - 216 });
    expect(levelFromXp(7879).level).toBe(99);
  });
  it("caps at level 100", () => {
    expect(levelFromXp(7880)).toEqual({ level: 100, xpIntoLevel: 0, xpForNextLevel: null });
    expect(levelFromXp(50_000)).toEqual({ level: 100, xpIntoLevel: 42_120, xpForNextLevel: null });
  });
});

describe("totalXp", () => {
  // Thursday 2026-12-10; this week runs Sun Dec 6 – Sat Dec 12.
  const today = "2026-12-10";
  const goal3 = () => 3;

  it("gives 10 XP per gym day, counting each day once", () => {
    expect(totalXp([], goal3, today)).toBe(0);
    expect(totalXp(["2026-11-02"], goal3, today)).toBe(10);
    expect(totalXp(["2026-11-02", "2026-11-02", "2026-11-20"], goal3, today)).toBe(20);
  });

  it("ignores days after today", () => {
    expect(totalXp(["2026-12-11"], goal3, today)).toBe(0);
  });

  it("adds 20 XP for each finished week on goal", () => {
    // Week of Nov 22: 3 days, met. Week of Nov 29: 2 days, missed.
    const dates = ["2026-11-23", "2026-11-25", "2026-11-27", "2026-11-30", "2026-12-02"];
    expect(totalXp(dates, goal3, today)).toBe(5 * 10 + 20);
  });

  it("gives this week's bonus as soon as the goal is met", () => {
    expect(totalXp(["2026-12-07", "2026-12-08"], goal3, today)).toBe(20);
    expect(totalXp(["2026-12-07", "2026-12-08", "2026-12-09"], goal3, today)).toBe(30 + 20);
  });

  it("gives no bonus without a goal", () => {
    expect(totalXp(["2026-12-07", "2026-12-08", "2026-12-09"], () => null, today)).toBe(30);
  });

  it("judges each week by its own goal, so a change only counts from its week", () => {
    // Goal 2 until it went up to 4 from Dec 6: the 2-day week of Nov 29 keeps its bonus,
    // and 3 days this week aren't enough any more.
    const goal = goalForWeekFrom(
      [
        { effectiveWeek: "2026-11-29", target: 2 },
        { effectiveWeek: "2026-12-06", target: 4 },
      ],
      4,
    );
    const dates = ["2026-11-30", "2026-12-02", "2026-12-07", "2026-12-08", "2026-12-09"];
    expect(totalXp(dates, goal, today)).toBe(50 + 20);
    expect(totalXp([...dates, "2026-12-10"], goal, today)).toBe(60 + 40);
  });

  it("never takes XP away for a missed week", () => {
    const met = ["2026-11-23", "2026-11-25", "2026-11-27"];
    // Two empty weeks later the bonus and the days are all still there.
    expect(totalXp(met, goal3, "2026-12-10")).toBe(totalXp(met, goal3, "2026-11-28"));
  });
});
