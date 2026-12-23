import { describe, expect, it } from "vitest";
import type { Goal } from "@/hooks/use-goals";
import {
  addDays,
  addMonths,
  buildGoalCards,
  deadlineLabel,
  exerciseGoalLine,
  firstReachedDate,
  formatSpan,
  goalDirection,
  goalProgress,
  groupGoals,
  reachedLabel,
  withUnit,
} from "./goal-progress";

const TODAY = "2026-12-10";

const exerciseGoal = (over: Partial<Goal> = {}): Goal => ({
  id: "g1",
  type: "EXERCISE",
  exerciseId: "ex1",
  exerciseName: "Bench Press",
  muscleGroup: "CHEST",
  measurementKey: null,
  measurementLabel: null,
  metric: "WEIGHT",
  targetValue: 200,
  startDate: "2026-11-01",
  deadline: null,
  createdAt: "2026-11-01T15:00:00.000Z",
  currentValue: null,
  startValue: null,
  reachedAt: null,
  unit: "lb",
  ...over,
});

const measurementGoal = (over: Partial<Goal> = {}): Goal =>
  exerciseGoal({
    id: "m1",
    type: "MEASUREMENT",
    exerciseId: null,
    exerciseName: null,
    muscleGroup: null,
    measurementKey: "weight",
    measurementLabel: "Body weight",
    metric: "VALUE",
    targetValue: 80,
    unit: "kg",
    ...over,
  });

describe("goalDirection", () => {
  it("is down only for a measurement whose target is below the starting value", () => {
    expect(goalDirection(measurementGoal({ startValue: 90 }))).toBe("down");
    expect(goalDirection(measurementGoal({ startValue: 70 }))).toBe("up");
    expect(goalDirection(measurementGoal({ startValue: 80 }))).toBe("up");
    expect(goalDirection(measurementGoal({ startValue: null }))).toBe("up");
    expect(goalDirection(exerciseGoal({ startValue: 300 }))).toBe("up");
  });
});

describe("goalProgress", () => {
  it("does not call a weight-loss goal achieved before the user is under the target", () => {
    const p = goalProgress(measurementGoal({ startValue: 90, currentValue: 88 }), TODAY);
    expect(p).toMatchObject({ achieved: false, direction: "down", remaining: 8, status: "active" });
    expect(p.pct).toBeCloseTo(20);
  });

  it("achieves a weight-loss goal at or below the target", () => {
    expect(goalProgress(measurementGoal({ startValue: 90, currentValue: 80 }), TODAY)).toMatchObject({
      achieved: true,
      pct: 100,
      remaining: 0,
      status: "achieved",
    });
    expect(goalProgress(measurementGoal({ startValue: 90, currentValue: 78 }), TODAY).achieved).toBe(true);
  });

  it("measures a gain goal from where the user started", () => {
    const p = goalProgress(measurementGoal({ targetValue: 40, startValue: 30, currentValue: 35 }), TODAY);
    expect(p).toMatchObject({ achieved: false, direction: "up", remaining: 5 });
    expect(p.pct).toBeCloseTo(50);
  });

  it("keeps the bar at zero when the user moves away from the target", () => {
    expect(goalProgress(measurementGoal({ startValue: 90, currentValue: 93 }), TODAY).pct).toBe(0);
    expect(goalProgress(measurementGoal({ targetValue: 40, startValue: 30, currentValue: 28 }), TODAY).pct).toBe(0);
  });

  it("counts exercise goals up from zero", () => {
    const p = goalProgress(exerciseGoal({ currentValue: 150 }), TODAY);
    expect(p).toMatchObject({ achieved: false, remaining: 50, direction: "up" });
    expect(p.pct).toBeCloseTo(75);
    expect(goalProgress(exerciseGoal({ currentValue: 205 }), TODAY)).toMatchObject({
      achieved: true,
      pct: 100,
      remaining: 0,
    });
  });

  it("has no progress or distance without a result", () => {
    expect(goalProgress(exerciseGoal(), TODAY)).toMatchObject({
      pct: 0,
      achieved: false,
      remaining: null,
      status: "active",
      daysLeft: null,
    });
  });

  it("rounds the remaining distance", () => {
    expect(goalProgress(measurementGoal({ startValue: 90, currentValue: 85.55 }), TODAY).remaining).toBe(5.55);
    expect(goalProgress(exerciseGoal({ currentValue: 199.9 }), TODAY).remaining).toBe(0.1);
  });

  it("flags overdue, due-soon and plenty-of-time deadlines", () => {
    const at = (deadline: string) => goalProgress(exerciseGoal({ deadline }), TODAY);
    expect(at("2026-12-09")).toMatchObject({ status: "overdue", daysLeft: -1 });
    expect(at("2026-12-10")).toMatchObject({ status: "warning", daysLeft: 0 });
    expect(at("2026-12-17")).toMatchObject({ status: "warning", daysLeft: 7 });
    expect(at("2026-12-18")).toMatchObject({ status: "active", daysLeft: 8 });
  });

  it("never marks an achieved goal overdue", () => {
    const p = goalProgress(exerciseGoal({ currentValue: 200, deadline: "2026-01-01" }), TODAY);
    expect(p.status).toBe("achieved");
  });
});

describe("reached goals", () => {
  // Waist 87.5 → 84: reached at 83.8, then drifted back to 84.6.
  const waist = (over: Partial<Goal> = {}) =>
    measurementGoal({ targetValue: 84, startValue: 87.5, currentValue: 84.6, unit: "cm", ...over });

  it("stay reached once reached, noting how far a measurement slipped back", () => {
    const progress = goalProgress(waist({ reachedAt: "2026-12-08" }), TODAY);
    expect(progress).toMatchObject({ achieved: true, status: "achieved", pct: 100, remaining: 0, slippedBy: 0.6 });
  });

  it("have no slip while the latest result still meets the target", () => {
    expect(goalProgress(waist({ reachedAt: "2026-12-08", currentValue: 83.9 }), TODAY).slippedBy).toBeNull();
  });

  it("are not reached without a reached day or a result meeting the target", () => {
    expect(goalProgress(waist(), TODAY)).toMatchObject({ achieved: false, slippedBy: null, remaining: 0.6 });
  });

  it("date from the first result to meet the target", () => {
    const results = [
      { date: "2026-12-01", value: 86 },
      { date: "2026-12-05", value: 83.8 },
      { date: "2026-12-09", value: 84.6 },
      { date: "2026-12-10", value: 83.5 },
    ];
    expect(firstReachedDate(results, 84, "down")).toBe("2026-12-05");
    expect(firstReachedDate(results, 86, "up")).toBe("2026-12-01");
    expect(firstReachedDate(results, 90, "up")).toBeNull();
    expect(firstReachedDate([], 84, "down")).toBeNull();
  });

  it("are labelled with the day, and the year only when it isn't this year's", () => {
    expect(reachedLabel("2026-12-08", TODAY)).toBe("Reached Dec 8");
    expect(reachedLabel("2025-11-30", TODAY)).toBe("Reached Nov 30, 2025");
  });
});

describe("labels", () => {
  it("rounds spans to a readable unit", () => {
    expect(formatSpan(1)).toBe("1 day");
    expect(formatSpan(-9)).toBe("9 days");
    expect(formatSpan(21)).toBe("3 weeks");
    expect(formatSpan(95)).toBe("3 months");
    expect(formatSpan(-400)).toBe("over a year");
  });

  it("words the deadline for each case", () => {
    expect(deadlineLabel(0)).toBe("Due today");
    expect(deadlineLabel(5)).toBe("5 days left");
    expect(deadlineLabel(-3)).toBe("3 days overdue");
    expect(deadlineLabel(-95)).toBe("3 months overdue");
  });

  it("joins a value to its goal's unit", () => {
    expect(withUnit(12, exerciseGoal({ metric: "REPS", unit: "reps" }))).toBe("12 reps");
    expect(withUnit(60, exerciseGoal({ metric: "REPS", unit: "s" }))).toBe("60 s");
    expect(withUnit(155, exerciseGoal({ unit: undefined }))).toBe("155 lb");
    expect(withUnit(85.5, measurementGoal())).toBe("85.5 kg");
    expect(withUnit(3, measurementGoal({ unit: undefined }))).toBe("3");
  });
});

describe("addDays / addMonths", () => {
  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-10", 14)).toBe("2026-12-24");
    expect(addDays("2026-12-25", 14)).toBe("2027-01-08");
  });

  it("adds calendar months", () => {
    expect(addMonths("2026-12-10", 1)).toBe("2027-01-10");
    expect(addMonths("2026-12-10", 3)).toBe("2027-03-10");
  });

  it("stops at the end of a shorter month", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2027-11-30", 3)).toBe("2028-02-29");
  });
});

describe("groupGoals", () => {
  it("puts overdue and due-soon goals up front, then in-progress, then achieved", () => {
    const overdue = exerciseGoal({ id: "overdue", deadline: "2026-11-01" });
    const dueSoon = exerciseGoal({ id: "soon", deadline: "2026-12-12" });
    const later = exerciseGoal({ id: "later", deadline: "2027-03-01" });
    const open = exerciseGoal({ id: "open" });
    const done = exerciseGoal({ id: "done", currentValue: 210 });

    const groups = groupGoals([done, open, overdue, later, dueSoon], TODAY);
    expect(groups.attention.map((g) => g.id)).toEqual(["soon", "overdue"]);
    expect(groups.active.map((g) => g.id)).toEqual(["later", "open"]);
    expect(groups.achieved.map((g) => g.id)).toEqual(["done"]);
  });

  it("lists the most recently missed deadline first among the overdue", () => {
    const old = exerciseGoal({ id: "old", deadline: "2026-01-01" });
    const recent = exerciseGoal({ id: "recent", deadline: "2026-12-01" });
    expect(groupGoals([old, recent], TODAY).attention.map((g) => g.id)).toEqual(["recent", "old"]);
  });

  it("breaks ties by name and puts open-ended goals last", () => {
    const squat = exerciseGoal({ id: "squat", exerciseName: "Squat" });
    const bench = exerciseGoal({ id: "bench", exerciseName: "Bench Press" });
    const waist = measurementGoal({ id: "waist", measurementLabel: "Waist", deadline: "2027-02-01" });
    expect(groupGoals([squat, waist, bench], TODAY).active.map((g) => g.id)).toEqual(["waist", "bench", "squat"]);
  });

  it("treats a decreasing measurement goal as in progress until the target is reached", () => {
    const loss = measurementGoal({ startValue: 90, currentValue: 88 });
    expect(groupGoals([loss], TODAY).active).toHaveLength(1);
  });
});

describe("buildGoalCards", () => {
  it("groups an exercise's goals on one card and keeps measurement goals separate", () => {
    const reps = exerciseGoal({ id: "a", metric: "REPS" });
    const waist = measurementGoal({ id: "b" });
    const weight = exerciseGoal({ id: "c" });
    const squat = exerciseGoal({ id: "d", exerciseId: "ex2", exerciseName: "Squat" });

    const cards = buildGoalCards([reps, waist, weight, squat]);
    expect(cards.map((c) => c.key)).toEqual(["ex1", "b", "ex2"]);
    const [bench] = cards;
    expect(bench.kind === "exercise" && bench.goals.map((g) => g.id)).toEqual(["a", "c"]);
  });
});

describe("exerciseGoalLine", () => {
  const set = (weight: number, reps: number, completed = true) => ({ weight, reps, completed });

  it("is null when no goal points at the exercise", () => {
    expect(exerciseGoalLine([exerciseGoal({ exerciseId: "other" })], "ex1", [], TODAY)).toBeNull();
  });

  it("ignores measurement goals", () => {
    const measurement = exerciseGoal({ type: "MEASUREMENT", metric: "VALUE", exerciseId: null });
    expect(exerciseGoalLine([measurement], "ex1", [], TODAY)).toBeNull();
  });

  it("shows a goal with no result yet at 0%", () => {
    const goal = exerciseGoal();
    expect(exerciseGoalLine([goal], "ex1", [], TODAY)).toEqual({ goal, pct: 0, reached: false });
  });

  it("ignores a completed set with no reps, however heavy", () => {
    const goal = exerciseGoal();
    expect(exerciseGoalLine([goal], "ex1", [set(300, 0)], TODAY, ["g1"])).toEqual({
      goal,
      pct: 0,
      reached: false,
    });
  });

  it("counts this log's completed sets before the goals refetch", () => {
    const goal = exerciseGoal({ currentValue: 100 });
    expect(exerciseGoalLine([goal], "ex1", [set(170, 5), set(190, 5, false)], TODAY)).toEqual({
      goal,
      pct: 85,
      reached: false,
    });
  });

  it("keeps the cached best when this log's sets are lighter", () => {
    const goal = exerciseGoal({ currentValue: 150 });
    expect(exerciseGoalLine([goal], "ex1", [set(100, 5)], TODAY)?.pct).toBe(75);
  });

  it("reads reps for a reps goal", () => {
    const goal = exerciseGoal({ metric: "REPS", targetValue: 10, currentValue: null });
    expect(exerciseGoalLine([goal], "ex1", [set(200, 8)], TODAY)?.pct).toBe(80);
  });

  it("doesn't count sets logged before the goal began", () => {
    const goal = exerciseGoal({ startDate: "2026-12-11" });
    expect(exerciseGoalLine([goal], "ex1", [set(200, 5)], TODAY)).toEqual({
      goal,
      pct: 0,
      reached: false,
    });
  });

  it("marks a goal the user was chasing when a set in this log reaches it", () => {
    const goal = exerciseGoal({ currentValue: 180 });
    expect(exerciseGoalLine([goal], "ex1", [set(205, 3)], TODAY, ["g1"])).toEqual({
      goal,
      pct: 100,
      reached: true,
    });
  });

  it("stays marked once the goals refetch with this log's best", () => {
    const goal = exerciseGoal({ currentValue: 205 });
    expect(exerciseGoalLine([goal], "ex1", [set(205, 3)], TODAY, ["g1"])?.reached).toBe(true);
  });

  it("hides a goal reached on an earlier day, even when this log beats it again", () => {
    const goal = exerciseGoal({ targetValue: 150, currentValue: 170 });
    expect(exerciseGoalLine([goal], "ex1", [set(150, 5)], TODAY)).toBeNull();
    expect(exerciseGoalLine([goal], "ex1", [set(180, 5)], TODAY)).toBeNull();
  });

  it("shows the goal still being chased over one reached on an earlier day", () => {
    const old = exerciseGoal({ id: "old", targetValue: 150, currentValue: 170 });
    const next = exerciseGoal({ id: "next", currentValue: 170 });
    expect(exerciseGoalLine([old, next], "ex1", [set(180, 5)], TODAY)).toEqual({
      goal: next,
      pct: 90,
      reached: false,
    });
  });

  it("picks the unfinished goal closest to done", () => {
    const weight = exerciseGoal({ id: "w", currentValue: 100 });
    const reps = exerciseGoal({ id: "r", metric: "REPS", targetValue: 10, currentValue: 9 });
    const done = exerciseGoal({ id: "d", targetValue: 50, currentValue: 100 });
    expect(exerciseGoalLine([weight, done, reps], "ex1", [], TODAY)?.goal.id).toBe("r");
  });

  it("puts a goal reached in this log ahead of unfinished ones", () => {
    const near = exerciseGoal({ id: "near", targetValue: 300, currentValue: 290 });
    const hit = exerciseGoal({ id: "hit", metric: "REPS", targetValue: 5, currentValue: 4 });
    expect(exerciseGoalLine([near, hit], "ex1", [set(100, 5)], TODAY, ["hit"])?.goal.id).toBe("hit");
  });
});
