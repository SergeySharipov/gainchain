import { describe, expect, it } from "vitest";
import type { MuscleGroup } from "@prisma/client";
import {
  buildFeedbackPrompt,
  feedbackSystemPrompt,
  gapNote,
  goalPace,
  liftTrend,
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
  focus: null,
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
    expect(progression).toContain("- Seated Cable Row: 2026-11-24 100lb×12 | 2026-11-10 95lb×10 (up from last time)\n");
    expect(progression).toContain("- Curl: 2026-11-03 25lb×10 (only one session, no comparison)");
  });

  it("says when a weight is one dumbbell's or one side's, not the total", () => {
    const withLoad = (l: FeedbackLog, loadType: FeedbackLog["exercise"]["loadType"]) => ({
      ...l,
      exercise: { ...l.exercise, loadType },
    });
    const prompt = buildFeedbackPrompt(
      input({
        history: [
          {
            date: "2026-11-24",
            logs: [
              withLoad(log("db", "Dumbbell Curl", "BICEPS", [set(25, 10)]), "PER_DUMBBELL"),
              withLoad(log("row", "One Arm Row", "BACK", [set(40, 12)]), "ONE_SIDE"),
              withLoad(log("press", "Leg Press", "LEGS", [set(200, 10)]), "TOTAL"),
            ],
          },
        ],
      }),
    );
    const progression = section(prompt, "Exercise Progression");
    expect(progression).toContain("- Dumbbell Curl [lb per dumbbell]: 2026-11-24 25lb×10");
    expect(progression).toContain("- One Arm Row [lb and reps per side]: 2026-11-24 40lb×12");
    expect(progression).toContain("- Leg Press: 2026-11-24 200lb×10");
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
    const block = section(prompt, "Body Measurements (last 5 per category, newest first)");
    expect(block).toContain("Weight (last logged 5 days ago)");
    expect(block).toContain("Biceps (STALE: last logged 141 days ago)");
    expect(block).not.toContain("Neck");
  });

  it("leads the progression with today's top set and skips warm-ups and planned sets", () => {
    const prompt = buildFeedbackPrompt(
      input({
        todayLogs: [
          log("row", "Row", "BACK", [set(60, 10, { difficulty: "WARMUP" }), set(100, 10)]),
          log("curl", "Curl", "BICEPS", [set(25, 10, { completed: false })]),
        ],
        history: [{ date: "2026-11-24", logs: [log("row", "Row", "BACK", [set(100, 10)])] }],
      }),
    );
    const progression = section(prompt, "Exercise Progression");
    expect(progression).toContain(
      "- Row: 2026-12-10 (today) 100lb×10 | 2026-11-24 100lb×10 (same top set 2 sessions running)",
    );
    expect(prompt).not.toContain("Curl");
  });

  it("shows five top sets but counts a same-top-set run across all of them", () => {
    const sessions = ["2026-12-08", "2026-12-04", "2026-12-01", "2026-11-27", "2026-11-24", "2026-11-20"].map((date) => ({
      date,
      logs: [log("row", "Row", "BACK", [set(100, 10)])],
    }));
    const progression = section(buildFeedbackPrompt(input({ history: sessions })), "Exercise Progression");
    expect(progression).toContain(
      "- Row: 2026-12-08 100lb×10 | 2026-12-04 100lb×10 | 2026-12-01 100lb×10 | 2026-11-27 100lb×10 | 2026-11-24 100lb×10 (same top set 6 sessions running; no unusual gap)",
    );
  });
});

describe("gapNote", () => {
  it("flags a gap clearly longer than the lift's others", () => {
    expect(gapNote(["2026-12-20", "2026-12-01", "2026-11-24"])).toBe("; unusually long gap before the newest: 19 days");
    expect(gapNote(["2026-12-07", "2026-12-01", "2026-11-22"])).toBe("; no unusual gap");
  });

  it("says nothing without an earlier gap to compare with", () => {
    expect(gapNote(["2026-12-07", "2026-12-01"])).toBe("");
    expect(gapNote(["2026-12-07"])).toBe("");
  });
});

describe("latest sessions", () => {
  it("lists every working set in order and marks the hard ones", () => {
    const prompt = buildFeedbackPrompt(
      input({
        todayLogs: [
          log("press", "Press", "SHOULDERS", [
            set(45, 10, { difficulty: "WARMUP" }),
            set(95, 6, { difficulty: "HARD" }),
            set(95, 4),
            set(95, 3, { completed: false }),
          ]),
        ],
        history: [{ date: "2026-12-08", logs: [log("row", "Row", "BACK", [set(100, 10)])] }],
      }),
    );
    expect(section(prompt, "Latest Sessions")).toContain(
      "2026-12-10 (today):\n- Press: 95lb×6, 95lb×4; only set 1 hard\n\n2026-12-08:\n- Row: 100lb×10",
    );
  });

  it("says when every set was hard", () => {
    const hard = { difficulty: "HARD" } as const;
    const history = [{ date: "2026-12-09", logs: [log("row", "Row", "BACK", [set(100, 10, hard), set(100, 8, hard)])] }];
    expect(section(buildFeedbackPrompt(input({ history })), "Latest Sessions")).toContain(
      "- Row: 100lb×10, 100lb×8; every set hard",
    );
  });

  it("stops after four sessions and skips a today without working sets", () => {
    const history = ["2026-12-09", "2026-12-08", "2026-12-07", "2026-12-06", "2026-12-05"].map((date) => ({
      date,
      logs: [log("row", "Row", "BACK", [set(100, 10)])],
    }));
    const block = section(buildFeedbackPrompt(input({ history })), "Latest Sessions");
    expect(block).not.toContain("(today)");
    expect(block).toContain("2026-12-06:");
    expect(block).not.toContain("2026-12-05:");
  });
});

describe("working sets per muscle group", () => {
  const volume = (overrides: Partial<FeedbackInput>) =>
    section(buildFeedbackPrompt(input(overrides)), "Working Sets per Muscle Group");

  it("splits the last 14 days in two weeks and drops anything older", () => {
    const row = (date: string, sets: number) => ({
      date,
      logs: [log("row", "Row", "BACK", Array.from({ length: sets }, () => set(100, 10)))],
    });
    const block = volume({
      todayLogs: [log("row", "Row", "BACK", [set(60, 10, { difficulty: "WARMUP" }), set(100, 10)])],
      // 6, 7, 13 and 14 days ago.
      history: [row("2026-12-04", 2), row("2026-12-03", 3), row("2026-11-27", 4), row("2026-11-26", 5)],
    });
    expect(block).toContain("- back: 3, before that 7; last trained today");
    expect(block).toContain("No direct sets in 14 days: chest, shoulders");
  });

  it("says when each group was last trained, also when that is over 14 days ago", () => {
    const on = (date: string, name: string, group: MuscleGroup) => ({ date, logs: [log(name, name, group, [set(100, 10)])] });
    const block = volume({
      history: [on("2026-12-09", "Row", "BACK"), on("2026-12-01", "Squat", "LEGS"), on("2026-11-20", "Curl", "BICEPS"), on("2026-11-18", "Squat", "LEGS")],
    });
    expect(block).toContain("- back: 1, before that 0; last trained 1 day ago");
    expect(block).toContain("- legs: 0, before that 1; last trained 9 days ago");
    expect(block).toContain("biceps (last trained 20 days ago)");
  });

  it("says so when nothing was trained in that time", () => {
    expect(volume({})).toContain("No working sets in the last 14 days.");
  });
});

describe("liftTrend", () => {
  it("counts heavier, or as heavy for more reps, as up", () => {
    expect(liftTrend([set(105, 5), set(100, 8)], false)).toBe("up from last time");
    expect(liftTrend([set(100, 9), set(100, 8)], false)).toBe("up from last time");
  });

  it("calls a lighter top set down, noting when it had more reps", () => {
    expect(liftTrend([set(100, 7), set(100, 8)], false)).toBe("down from last time");
    expect(liftTrend([set(95, 8), set(100, 8)], false)).toBe("down from last time");
    expect(liftTrend([set(95, 12), set(100, 8)], false)).toBe("down from last time (lighter, more reps)");
    expect(liftTrend([set(0, 50), set(10, 40)], true)).toBe("down from last time (lighter, longer)");
  });

  it("counts a run of the same top set from the newest", () => {
    expect(liftTrend([set(100, 8), set(100, 8), set(100, 8), set(95, 8)], false)).toBe(
      "same top set 3 sessions running",
    );
  });

  it("makes no comparison from one session", () => {
    expect(liftTrend([set(100, 8)], false)).toBe("only one session, no comparison");
  });
});

const exerciseGoal = (overrides: Partial<FeedbackGoal> = {}): FeedbackGoal => ({
  type: "EXERCISE",
  metric: "REPS",
  targetValue: 18,
  currentValue: 12,
  startValue: null,
  startDate: "2026-11-10",
  deadline: null,
  unit: "reps",
  exerciseName: "Pull Up",
  measurementLabel: null,
  measurementKey: null,
  reachedAt: null,
  baseline: null,
  ...overrides,
});

describe("weekly goal and streak", () => {
  const week = (overrides = {}) => ({ target: 4, done: 1, daysLeft: 3, reachable: true, streak: 5, ...overrides });

  it("states what is left and the days left", () => {
    const block = section(buildFeedbackPrompt(input({ week: week() })), "Weekly Goal and Streak");
    expect(block).toContain("Weekly goal: 4 workouts a week. Done this week: 1. 3 more needed, 3 days left this week. The week ends on Saturday.");
    expect(block).toContain("Weeks in a row on goal: 5");
  });

  it("leaves out a streak of 0", () => {
    const block = section(buildFeedbackPrompt(input({ week: week({ streak: 0 }) })), "Weekly Goal and Streak");
    expect(block).not.toContain("Weeks in a row");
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
    expect(block).not.toContain("Weeks in a row");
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
            startDate: "2026-11-10",
            deadline: null,
            unit: "lb",
            exerciseName: null,
            measurementLabel: "Weight",
            measurementKey: "weight",
            reachedAt: null,
            baseline: 186,
          },
        ],
      }),
    );
    const goals = section(prompt, "Goals (nearest deadline first)");
    expect(goals).toContain("(REACHED)");
    expect(goals).toContain("Weight: now 180 lb, down to 175 lb");
  });

  it("dates a reached goal and says when a measurement slipped back", () => {
    const prompt = buildFeedbackPrompt(
      input({
        goals: [
          exerciseGoal({ currentValue: 18, reachedAt: "2026-12-08" }),
          exerciseGoal({
            type: "MEASUREMENT",
            metric: "VALUE",
            targetValue: 84,
            currentValue: 84.6,
            startValue: 87.5,
            unit: "cm",
            exerciseName: null,
            measurementLabel: "Waist",
            measurementKey: "waist",
            reachedAt: "2026-12-05",
          }),
        ],
      }),
    );
    const goals = section(prompt, "Goals (nearest deadline first)");
    expect(goals).toContain("Pull Up reps: now 18 reps, target 18 reps (REACHED on 2026-12-08)");
    expect(goals).toContain("Waist: now 84.6 cm, down to 84 cm (REACHED on 2026-12-05, now 0.6 cm off target)");
  });

  it("adds the pace to a goal with a deadline and a baseline", () => {
    const prompt = buildFeedbackPrompt(
      input({ goals: [exerciseGoal({ baseline: 10, currentValue: 12, deadline: "2026-12-31" })] }),
    );
    expect(section(prompt, "Goals (nearest deadline first)")).toContain(
      "Pull Up reps: now 12 reps, target 18 reps (66% there, 6 reps to go); 3 weeks left; " +
        "behind pace: 25% of the way from 10 reps with 58% of the time gone",
    );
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

describe("user's focus", () => {
  it("comes right after today, in the user's own words", () => {
    const prompt = buildFeedbackPrompt(input({ focus: "Lose waist, keep muscle." }));
    expect(prompt.startsWith("Today is 2026-12-10, Thursday.\n\n## User's Focus (their own words)\nLose waist, keep muscle.\n\n## Weekly Goal")).toBe(true);
  });

  it("is left out when not written", () => {
    expect(buildFeedbackPrompt(input())).not.toContain("User's Focus");
  });
});

describe("body measurements", () => {
  it("are left out when no measurement goal supplies any", () => {
    expect(buildFeedbackPrompt(input())).not.toContain("## Body Measurements");
  });
});

describe("goalPace", () => {
  // 30 days from 2026-11-10 to 2026-12-10; 2026-11-25 is halfway.
  const paced = (overrides: Partial<FeedbackGoal> = {}) =>
    exerciseGoal({ baseline: 10, targetValue: 18, deadline: "2026-12-10", ...overrides });

  it("is on pace when the share of the way covered keeps up with the time gone", () => {
    expect(goalPace(paced({ currentValue: 14 }), "2026-11-25")).toBe(
      "on pace: 50% of the way from 10 reps with 50% of the time gone",
    );
  });

  it("is behind pace when the time runs ahead", () => {
    expect(goalPace(paced({ currentValue: 12 }), "2026-11-25")).toBe(
      "behind pace: 25% of the way from 10 reps with 50% of the time gone",
    );
  });

  it("works for a measurement goal heading down", () => {
    const weight = paced({
      type: "MEASUREMENT",
      metric: "VALUE",
      unit: "lb",
      baseline: 186,
      targetValue: 176,
      currentValue: 184,
    });
    expect(goalPace(weight, "2026-11-25")).toBe("behind pace: 20% of the way from 186 lb with 50% of the time gone");
  });

  it("gives no pace without a deadline, baseline or result, on the start day or once overdue", () => {
    expect(goalPace(paced({ deadline: null }), "2026-11-25")).toBeNull();
    expect(goalPace(paced({ baseline: null }), "2026-11-25")).toBeNull();
    expect(goalPace(paced({ currentValue: null }), "2026-11-25")).toBeNull();
    expect(goalPace(paced(), "2026-11-10")).toBeNull();
    expect(goalPace(paced(), "2026-12-11")).toBeNull();
  });
});

describe("feedbackSystemPrompt", () => {
  const sessions = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      date: `2026-11-${String(20 - i).padStart(2, "0")}`,
      logs: [log("row", "Row", "BACK", [set(100, 10)])],
    }));

  it("is sent apart from the facts", () => {
    expect(buildFeedbackPrompt(input())).not.toContain("GainChain AI Coach");
    expect(buildFeedbackPrompt(input()).startsWith("Today is 2026-12-10, Thursday.")).toBe(true);
  });

  it("asks for all six sections once there is history to compare", () => {
    const system = feedbackSystemPrompt(input({ history: sessions(3) }));
    expect(system).toContain("in these 6 sections");
    expect(system).toContain("**Overload**");
    expect(system).toContain("**Volume**");
    expect(system).toContain("about 270 words, never more than 350");
    expect(system).not.toContain("so far:");
  });

  it("drops Overload and Volume and shortens the reply for a new user, counting today", () => {
    const system = feedbackSystemPrompt(
      input({ history: sessions(1), todayLogs: [log("row", "Row", "BACK", [set(100, 10)])] }),
    );
    expect(system).toContain("This user has logged 2 sessions so far");
    expect(system).toContain("in these 4 sections");
    expect(system).not.toContain("**Overload**");
    expect(system).not.toContain("**Volume**");
    expect(system).toContain("about 130 words, never more than 180");
  });

  it("doesn't count a today of only planned sets", () => {
    const system = feedbackSystemPrompt(
      input({ history: sessions(2), todayLogs: [log("row", "Row", "BACK", [set(100, 10, { completed: false })])] }),
    );
    expect(system).toContain("This user has logged 2 sessions so far");
  });

  it("shows an example reply with the same sections", () => {
    const full = feedbackSystemPrompt(input({ history: sessions(3) }));
    expect(full).toContain("Example of the style and length");
    expect(full).toContain("- Snatch-Grip Deadlift dropped from 245lb×5 to 225lb×5");
    const newUser = feedbackSystemPrompt(input({ history: sessions(1) }));
    expect(newUser).toContain("- Body weight 80 kg: reached.");
    expect(newUser).not.toContain("Snatch-Grip Deadlift dropped");
  });

  it("caps Overload and keeps pace verdicts to the goals that have one", () => {
    const system = feedbackSystemPrompt(input({ history: sessions(3) }));
    expect(system).toContain("Then the 2-3 lifts");
    expect(system).toContain("say nothing about pace for any other");
  });

  it("lets only Next steps repeat a target", () => {
    expect(feedbackSystemPrompt(input({ history: sessions(3) }))).toContain("in a second section, except in Next steps");
  });

  it("weighs the sections by the user's focus only when one is written", () => {
    const withFocus = feedbackSystemPrompt(input({ history: sessions(3), focus: "Lose waist, keep muscle." }));
    expect(withFocus).toContain(`what they are training for ("User's Focus")`);
    expect(withFocus).toContain("in order of importance, the first most");
    expect(withFocus).toContain(`unless a goal in "Goals" or the user's focus is about them`);
    const without = feedbackSystemPrompt(input({ history: sessions(3) }));
    expect(without).not.toContain("User's Focus");
    expect(without).toContain(`unless a goal in "Goals" is about them`);
  });

  it("keeps the same word limit however many goals there are", () => {
    const goals = [exerciseGoal(), exerciseGoal(), exerciseGoal(), exerciseGoal()];
    expect(feedbackSystemPrompt(input({ history: sessions(3), goals }))).toContain("never more than 350");
  });
});
