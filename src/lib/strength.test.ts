import { describe, expect, it } from "vitest";
import {
  estimateOneRepMax,
  findPRs,
  findRepPRs,
  findWeightPRs,
  liftTrend,
  type DayBest,
  type RepSet,
  type WeightedSet,
} from "./strength";

describe("estimateOneRepMax (Epley)", () => {
  it("returns the weight itself for a single", () => {
    expect(estimateOneRepMax(225, 1)).toBe(225);
  });

  it("scales by 1 + reps/30", () => {
    expect(estimateOneRepMax(225, 10)).toBe(300);
  });

  it("rounds to two decimals", () => {
    expect(estimateOneRepMax(100, 5)).toBe(116.67);
  });

  it("handles decimal weights", () => {
    expect(estimateOneRepMax(2.5, 12)).toBe(3.5);
  });

  it("is zero for zero weight", () => {
    expect(estimateOneRepMax(0, 8)).toBe(0);
  });
});

const set = (
  exerciseId: string,
  weight: number,
  dateKey: string,
): WeightedSet => ({ exerciseId, exerciseName: exerciseId.toUpperCase(), weight, dateKey });

describe("findWeightPRs", () => {
  it("returns nothing for no sets", () => {
    expect(findWeightPRs([])).toEqual([]);
  });

  it("treats the first logged day as a baseline, not a PR", () => {
    expect(findWeightPRs([set("squat", 100, "2026-12-01")])).toEqual([]);
  });

  it("flags a later day that beats the previous best", () => {
    const prs = findWeightPRs([set("squat", 100, "2026-12-01"), set("squat", 105, "2026-12-03")]);
    expect(prs).toEqual([
      {
        exerciseId: "squat",
        exerciseName: "SQUAT",
        weight: 105,
        previousWeight: 100,
        dateKey: "2026-12-03",
      },
    ]);
  });

  it("does not flag a tie or a lighter day", () => {
    const prs = findWeightPRs([
      set("squat", 100, "2026-12-01"),
      set("squat", 100, "2026-12-03"),
      set("squat", 90, "2026-12-05"),
    ]);
    expect(prs).toEqual([]);
  });

  it("measures against the all-time best, not the previous session", () => {
    const prs = findWeightPRs([
      set("squat", 100, "2026-12-01"),
      set("squat", 80, "2026-12-03"),
      set("squat", 95, "2026-12-05"),
      set("squat", 110, "2026-12-07"),
    ]);
    expect(prs.map((p) => [p.dateKey, p.weight, p.previousWeight])).toEqual([
      ["2026-12-07", 110, 100],
    ]);
  });

  it("collapses a warm-up ramp into one PR using the day's heaviest set", () => {
    const prs = findWeightPRs([
      set("bench", 60, "2026-12-01"),
      set("bench", 40, "2026-12-03"),
      set("bench", 60, "2026-12-03"),
      set("bench", 70, "2026-12-03"),
    ]);
    expect(prs).toHaveLength(1);
    expect(prs[0]).toMatchObject({ weight: 70, previousWeight: 60, dateKey: "2026-12-03" });
  });

  it("keeps the heaviest set of a day even when it is logged first", () => {
    const prs = findWeightPRs([
      set("bench", 60, "2026-12-01"),
      set("bench", 70, "2026-12-03"),
      set("bench", 40, "2026-12-03"),
    ]);
    expect(prs[0]).toMatchObject({ weight: 70 });
  });

  it("tracks each exercise independently", () => {
    const prs = findWeightPRs([
      set("squat", 100, "2026-12-01"),
      set("bench", 60, "2026-12-01"),
      set("bench", 65, "2026-12-03"),
      set("squat", 100, "2026-12-03"),
    ]);
    expect(prs.map((p) => p.exerciseId)).toEqual(["bench"]);
  });

  it("reports every successive PR", () => {
    const prs = findWeightPRs([
      set("squat", 100, "2026-12-01"),
      set("squat", 102.5, "2026-12-03"),
      set("squat", 105, "2026-12-05"),
    ]);
    expect(prs.map((p) => [p.weight, p.previousWeight])).toEqual([
      [102.5, 100],
      [105, 102.5],
    ]);
  });
});

const dayBest = (date: string, oneRepMax: number): DayBest => ({ date, oneRepMax });

describe("liftTrend", () => {
  const periodStart = "2026-11-12";

  it("is null when the lift wasn't done in the period", () => {
    expect(liftTrend([], periodStart)).toBeNull();
    expect(liftTrend([dayBest("2026-10-01", 100)], periodStart)).toBeNull();
  });

  it("is null for a first-ever day in the period, with nothing to compare", () => {
    expect(liftTrend([dayBest("2026-11-20", 100)], periodStart)).toBeNull();
  });

  describe("one day in the period", () => {
    it("compares with the last time before the period, however long ago", () => {
      const trend = liftTrend(
        [dayBest("2023-09-25", 84), dayBest("2026-12-09", 77)],
        periodStart,
      );
      expect(trend).toEqual({
        start: dayBest("2023-09-25", 84),
        end: dayBest("2026-12-09", 77),
        points: [dayBest("2023-09-25", 84), dayBest("2026-12-09", 77)],
        daysInPeriod: 1,
      });
    });

    it("uses the most recent earlier day, not the best one", () => {
      const trend = liftTrend(
        [dayBest("2026-03-01", 150), dayBest("2026-04-29", 133), dayBest("2026-11-24", 140)],
        periodStart,
      );
      expect(trend?.start).toEqual(dayBest("2026-04-29", 133));
    });

    it("keeps the sparkline short: two earlier days plus this one", () => {
      const trend = liftTrend(
        [
          dayBest("2026-01-01", 90),
          dayBest("2026-02-01", 95),
          dayBest("2026-03-01", 99),
          dayBest("2026-11-20", 105),
        ],
        periodStart,
      );
      expect(trend?.points.map((p) => p.date)).toEqual(["2026-02-01", "2026-03-01", "2026-11-20"]);
    });

    it("counts a day on the period's first date as inside it", () => {
      const trend = liftTrend([dayBest("2026-11-11", 100), dayBest("2026-11-12", 110)], periodStart);
      expect(trend).toMatchObject({ daysInPeriod: 1, start: { date: "2026-11-11" } });
    });
  });

  describe("two or more days in the period", () => {
    it("compares the first and last day, ignoring earlier history", () => {
      const trend = liftTrend(
        [dayBest("2026-01-01", 200), dayBest("2026-11-15", 100), dayBest("2026-12-01", 110)],
        periodStart,
      );
      expect(trend).toEqual({
        start: dayBest("2026-11-15", 100),
        end: dayBest("2026-12-01", 110),
        points: [dayBest("2026-11-15", 100), dayBest("2026-12-01", 110)],
        daysInPeriod: 2,
      });
    });

    it("takes the best of the first and last few days, so one light day doesn't decide it", () => {
      // 9 days: edges of 3. The last day is a deload at 50.
      const values = [100, 104, 102, 103, 105, 106, 107, 108, 50];
      const days = values.map((v, i) => dayBest(`2026-11-${String(13 + i)}`, v));
      const trend = liftTrend(days, periodStart);
      expect(trend?.start).toEqual(dayBest("2026-11-14", 104));
      expect(trend?.end).toEqual(dayBest("2026-11-20", 108));
      expect(trend?.daysInPeriod).toBe(9);
    });

    it("uses at most 3 days at each edge", () => {
      const days = Array.from({ length: 12 }, (_, i) =>
        dayBest(`2026-11-${String(13 + i)}`, i === 3 ? 999 : 100 + i),
      );
      // Day 4 (index 3) is a spike just outside the first 3 days.
      expect(liftTrend(days, periodStart)?.start.oneRepMax).toBe(102);
    });

    it("plots only the days in the period", () => {
      const trend = liftTrend(
        [dayBest("2026-10-01", 90), dayBest("2026-11-15", 100), dayBest("2026-12-01", 110)],
        periodStart,
      );
      expect(trend?.points.map((p) => p.date)).toEqual(["2026-11-15", "2026-12-01"]);
    });
  });
});

const rep = (exerciseId: string, weight: number, reps: number, dateKey: string): RepSet => ({
  exerciseId,
  exerciseName: exerciseId.toUpperCase(),
  weight,
  reps,
  dateKey,
});

describe("findRepPRs", () => {
  it("treats the first logged day as a baseline", () => {
    expect(findRepPRs([rep("bench", 135, 8, "2026-12-01")])).toEqual([]);
  });

  it("flags more reps at the same weight", () => {
    expect(findRepPRs([rep("bench", 135, 8, "2026-12-01"), rep("bench", 135, 9, "2026-12-03")])).toEqual([
      { exerciseId: "bench", exerciseName: "BENCH", weight: 135, reps: 9, previousReps: 8, dateKey: "2026-12-03" },
    ]);
  });

  it("does not flag a tie or fewer reps", () => {
    expect(
      findRepPRs([
        rep("bench", 135, 8, "2026-12-01"),
        rep("bench", 135, 8, "2026-12-03"),
        rep("bench", 135, 6, "2026-12-05"),
      ]),
    ).toEqual([]);
  });

  it("does not flag a lighter weight that does not beat the heavier one's reps", () => {
    expect(findRepPRs([rep("bench", 135, 8, "2026-12-01"), rep("bench", 115, 8, "2026-12-03")])).toEqual([]);
  });

  it("flags a lighter weight with more reps than ever done at that weight or heavier", () => {
    const prs = findRepPRs([rep("bench", 135, 8, "2026-12-01"), rep("bench", 115, 12, "2026-12-03")]);
    expect(prs[0]).toMatchObject({ weight: 115, reps: 12, previousReps: 8 });
  });

  it("does not flag a weight that has no history at or above it", () => {
    expect(findRepPRs([rep("bench", 115, 8, "2026-12-01"), rep("bench", 135, 3, "2026-12-03")])).toEqual([]);
  });

  it("counts bodyweight and timed sets at weight 0", () => {
    const prs = findRepPRs([rep("plank", 0, 45, "2026-12-01"), rep("plank", 0, 60, "2026-12-03")]);
    expect(prs.map((p) => [p.reps, p.previousReps])).toEqual([[60, 45]]);
  });

  it("gives one PR per exercise per day, at the heaviest weight beaten", () => {
    const prs = findRepPRs([
      rep("bench", 115, 8, "2026-12-01"),
      rep("bench", 135, 6, "2026-12-01"),
      rep("bench", 115, 9, "2026-12-03"),
      rep("bench", 135, 7, "2026-12-03"),
    ]);
    expect(prs).toHaveLength(1);
    expect(prs[0]).toMatchObject({ weight: 135, reps: 7, previousReps: 6 });
  });

  it("ignores sets with no reps", () => {
    expect(findRepPRs([rep("bench", 135, 0, "2026-12-01"), rep("bench", 135, 5, "2026-12-03")])).toEqual([]);
  });
});

describe("findPRs", () => {
  it("gives a day with both a heavier and a higher-rep set one weight PR", () => {
    const prs = findPRs([
      rep("bench", 135, 8, "2026-12-01"),
      rep("bench", 135, 10, "2026-12-03"),
      rep("bench", 145, 5, "2026-12-03"),
    ]);
    expect(prs.map((p) => [p.kind, p.dateKey])).toEqual([["weight", "2026-12-03"]]);
  });

  it("keeps a rep PR on a day with no weight PR", () => {
    const prs = findPRs([rep("bench", 135, 8, "2026-12-01"), rep("bench", 135, 9, "2026-12-03")]);
    expect(prs.map((p) => p.kind)).toEqual(["reps"]);
  });

  it("ignores a heavier set with no reps, both as a PR and as the best to beat", () => {
    const prs = findPRs([
      rep("bench", 190, 5, "2026-12-01"),
      rep("bench", 315, 0, "2026-12-03"),
      rep("bench", 195, 5, "2026-12-05"),
    ]);
    expect(prs).toMatchObject([{ kind: "weight", weight: 195, previousWeight: 190, dateKey: "2026-12-05" }]);
  });

  it("does not count a weight PR from bodyweight sets", () => {
    expect(findPRs([rep("pullup", 0, 8, "2026-12-01"), rep("pullup", 0, 8, "2026-12-03")])).toEqual([]);
  });
});
