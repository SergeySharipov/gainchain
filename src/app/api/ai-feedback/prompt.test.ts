import { describe, expect, it } from "vitest";
import type { MuscleGroup } from "@prisma/client";
import {
  buildFeedbackPrompt,
  topSet,
  type FeedbackGoal,
  type FeedbackInput,
  type FeedbackLog,
  type FeedbackSet,
} from "./prompt";

const set = (weight: number, reps: number, extra: Partial<FeedbackSet> = {}): FeedbackSet => ({
  weight,
  reps,
  difficulty: null,
  completed: true,
  ...extra,
});

const log = (id: string, name: string, muscleGroup: MuscleGroup, sets: FeedbackSet[]): FeedbackLog => ({
  exercise: { id, name, muscleGroup, isTimeBased: false },
  sets,
});

const input = (overrides: Partial<FeedbackInput> = {}): FeedbackInput => ({
  today: "2026-12-10",
  todayLogs: [],
  history: [],
  gymDays: [],
  frequencyWindowDays: 28,
  week: { target: null, done: 0, daysLeft: 0, reachable: true, streak: 0 },
  goals: [],
  prs: [],
  measurements: [],
  ...overrides,
});

const section = (prompt: string, heading: string) =>
  prompt.split(`## ${heading}`)[1].split("\n## ")[0];

describe("topSet", () => {
  it("picks the heaviest working set and skips warm-ups and planned sets", () => {
    const top = topSet([
      set(120, 5, { difficulty: "WARMUP" }),
      set(130, 3, { completed: false }),
      set(90, 12),
      set(100, 10),
      set(100, 12),
    ]);
    expect(top).toMatchObject({ weight: 100, reps: 12 });
  });

  it("returns null when nothing counts", () => {
    expect(topSet([set(50, 10, { difficulty: "WARMUP" })])).toBeNull();
  });
});

describe("buildFeedbackPrompt", () => {
  it("compares top sets across sessions, not within one", () => {
    const prompt = buildFeedbackPrompt(
      input({
        history: [
          { date: "2026-11-24", logs: [log("row", "Seated Cable Row", "BACK", [set(90, 12), set(100, 12)])] },
          { date: "2026-11-10", logs: [log("row", "Seated Cable Row", "BACK", [set(95, 10)])] },
          { date: "2026-11-03", logs: [log("curl", "Curl", "BICEPS", [set(25, 10)])] },
        ],
      }),
    );
    const progression = section(prompt, "Exercise Progression");
    expect(progression).toContain("- Seated Cable Row: 2026-11-24 100lb×12 | 2026-11-10 95lb×10\n");
    expect(progression).toContain("- Curl: 2026-11-03 25lb×10 (only one session, no comparison)");
  });

  it("reports frequency from gym days with the longest gap", () => {
    const prompt = buildFeedbackPrompt(input({ gymDays: ["2026-11-24", "2026-12-01", "2026-12-09"] }));
    const frequency = section(prompt, "Training Frequency");
    expect(frequency).toContain("Gym days in the last 28 days (before today): 3");
    expect(frequency).toContain("Last gym day: 2026-12-09 (1 day ago)");
    expect(frequency).toContain("Longest gap between gym days: 8 days");
  });

  it("flags only measurements older than two weeks, with the exact age", () => {
    const prompt = buildFeedbackPrompt(
      input({
        measurements: [
          { label: "Weight", entries: [{ date: "2026-12-05", value: 71.1, unit: "kg" }] },
          { label: "Biceps", entries: [{ date: "2026-07-22", value: 34.5, unit: "cm" }] },
          { label: "Neck", entries: [] },
        ],
      }),
    );
    const block = section(prompt, "Body Measurements (for measurement goals, last 5 per category, newest first)");
    expect(block).toContain("Weight (last logged 5 days ago)");
    expect(block).toContain("Biceps (STALE: last logged 141 days ago)");
    expect(block).not.toContain("Neck");
  });

  it("marks warm-ups and planned exercises today", () => {
    const prompt = buildFeedbackPrompt(
      input({
        todayLogs: [
          log("row", "Row", "BACK", [set(60, 10, { difficulty: "WARMUP" }), set(100, 10)]),
          log("curl", "Curl", "BICEPS", [set(25, 10, { completed: false })]),
        ],
      }),
    );
    const today = section(prompt, "Today's Workout");
    expect(today).toContain("- Row (Back): 60lb×10 (warm-up), 100lb×10");
    expect(today).toContain("- Curl (Biceps): planned, no sets done yet");
  });
});

const exerciseGoal = (overrides: Partial<FeedbackGoal> = {}): FeedbackGoal => ({
  type: "EXERCISE",
  metric: "REPS",
  targetValue: 18,
  currentValue: 12,
  startValue: null,
  deadline: null,
  unit: "reps",
  exerciseName: "Pull Up",
  measurementLabel: null,
  measurementKey: null,
  ...overrides,
});

describe("weekly goal and streak", () => {
  const week = (overrides = {}) => ({ target: 4, done: 1, daysLeft: 3, reachable: true, streak: 5, ...overrides });

  it("states what is left and the days left", () => {
    const block = section(buildFeedbackPrompt(input({ week: week() })), "Weekly Goal and Streak");
    expect(block).toContain("Weekly goal: 4 workouts a week. Done this week: 1. 3 more needed, 3 days left this week.");
    expect(block).toContain("Weeks in a row on goal: 5");
  });

  it("says when the goal is met or out of reach", () => {
    expect(section(buildFeedbackPrompt(input({ week: week({ done: 4 }) })), "Weekly Goal and Streak")).toContain(
      "Goal met this week.",
    );
    expect(
      section(buildFeedbackPrompt(input({ week: week({ done: 0, daysLeft: 2, reachable: false }) })), "Weekly Goal and Streak"),
    ).toContain("4 more needed but only 2 days left: out of reach this week.");
  });

  it("notes when no weekly goal is set", () => {
    const block = section(buildFeedbackPrompt(input({ week: week({ target: null, done: 2 }) })), "Weekly Goal and Streak");
    expect(block).toContain("No weekly goal set. Gym days so far this week: 2.");
  });
});

describe("goals", () => {
  it("lists goals nearest deadline first with the remaining amount", () => {
    const prompt = buildFeedbackPrompt(
      input({
        goals: [
          exerciseGoal({ targetValue: 20, currentValue: 12, deadline: null }),
          exerciseGoal({ exerciseName: "Bench", metric: "WEIGHT", targetValue: 185, currentValue: 175, deadline: "2026-12-31", unit: "lb" }),
        ],
      }),
    );
    const goals = section(prompt, "Goals (nearest deadline first)");
    expect(goals.indexOf("Bench weight")).toBeLessThan(goals.indexOf("Pull Up reps"));
    expect(goals).toContain("Bench weight: now 175 lb, target 185 lb (94% there, 10 lb to go); 3 weeks left");
    expect(goals).toContain("Pull Up reps: now 12 reps, target 20 reps (60% there, 8 reps to go); no deadline");
  });

  it("marks a reached goal and a measurement goal heading down", () => {
    const prompt = buildFeedbackPrompt(
      input({
        goals: [
          exerciseGoal({ currentValue: 18 }),
          {
            type: "MEASUREMENT",
            metric: "VALUE",
            targetValue: 175,
            currentValue: 180,
            startValue: 186,
            deadline: null,
            unit: "lb",
            exerciseName: null,
            measurementLabel: "Weight",
            measurementKey: "weight",
          },
        ],
      }),
    );
    const goals = section(prompt, "Goals (nearest deadline first)");
    expect(goals).toContain("(REACHED)");
    expect(goals).toContain("Weight: now 180 lb, down to 175 lb");
  });

  it("says so when there are no goals", () => {
    expect(section(buildFeedbackPrompt(input()), "Goals (nearest deadline first)")).toContain("No goals set.");
  });
});

describe("recent PRs", () => {
  it("describes weight and rep PRs", () => {
    const prompt = buildFeedbackPrompt(
      input({
        prs: [
          { kind: "weight", exerciseId: "bench", exerciseName: "Bench", weight: 140, previousWeight: 135, dateKey: "2026-12-08" },
          { kind: "reps", exerciseId: "pu", exerciseName: "Pull Up", weight: 0, reps: 12, previousReps: 11, dateKey: "2026-12-09" },
        ],
      }),
    );
    const prs = section(prompt, "Recent PRs");
    expect(prs).toContain("- 2026-12-08 Bench: 140lb, up from 135lb");
    expect(prs).toContain("- 2026-12-09 Pull Up: 12 reps, up from 11");
  });
});

describe("body measurements", () => {
  it("are left out when no measurement goal supplies any", () => {
    expect(buildFeedbackPrompt(input())).not.toContain("## Body Measurements");
  });
});
