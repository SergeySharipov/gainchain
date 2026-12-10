import { describe, expect, it } from "vitest";
import type { MuscleGroup } from "@prisma/client";
import { buildFeedbackPrompt, topSet, type FeedbackInput, type FeedbackLog, type FeedbackSet } from "./prompt";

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

  it("lists muscle groups oldest first with day counts, and names untrained ones", () => {
    const prompt = buildFeedbackPrompt(
      input({
        history: [
          { date: "2026-12-09", logs: [log("bench", "Bench", "CHEST", [set(135, 8)])] },
          { date: "2026-11-24", logs: [log("row", "Row", "BACK", [set(100, 12)])] },
        ],
      }),
    );
    const recency = section(prompt, "Muscle Group Recency");
    expect(recency.indexOf("Back: 2026-11-24 (16 days ago)")).toBeLessThan(
      recency.indexOf("Chest: 2026-12-09 (1 day ago)"),
    );
    expect(recency).toContain("Not trained since at least 2026-11-24: Biceps, Legs");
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
    const block = section(prompt, "Body Measurements");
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
