import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { day, fromLocalDate, getRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../test/route-helpers";

const m = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  generate: vi.fn(),
  openRouter: vi.fn(),
  findUser: vi.fn(),
  findFirstSession: vi.fn(),
  findManySessions: vi.fn(),
  findManyCategories: vi.fn(),
  findManyMeasurements: vi.fn(),
  findManySets: vi.fn(),
  loadGoals: vi.fn(),
  findGoalForWeek: vi.fn(),
  createFeedback: vi.fn(),
  limitAi: vi.fn(),
  refundAi: vi.fn(),
}));
vi.mock("@/lib/rate-limit", () => ({ limitAi: m.limitAi, refundAi: m.refundAi }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/openrouter", () => ({ generateWithOpenRouter: m.openRouter }));
vi.mock("@/lib/ai-generate", () => ({ generateTextWithFallback: m.generate }));
vi.mock("@/lib/goal-values", () => ({ loadGoals: m.loadGoals }));
vi.mock("@/lib/weekly-goal", () => ({ findGoalForWeek: m.findGoalForWeek }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: m.findUser },
    workoutSession: { findFirst: m.findFirstSession, findMany: m.findManySessions },
    measurementCategory: { findMany: m.findManyCategories },
    bodyMeasurement: { findMany: m.findManyMeasurements },
    exerciseSet: { findMany: m.findManySets },
    aiFeedback: { create: m.createFeedback },
  },
}));

import { POST } from "./route";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 9) });
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubEnv("OPENROUTER_API_KEY", "");
  m.requireAuth.mockResolvedValue(signedIn());
  m.limitAi.mockResolvedValue(null);
  m.findUser.mockResolvedValue({ focus: null });
  m.findFirstSession.mockResolvedValue(null);
  m.findManySessions.mockResolvedValue([]);
  m.findManyCategories.mockResolvedValue([]);
  m.findManyMeasurements.mockResolvedValue([]);
  m.findManySets.mockResolvedValue([]);
  m.loadGoals.mockResolvedValue([]);
  m.findGoalForWeek.mockResolvedValue(() => null);
  m.generate.mockResolvedValue({ ok: true, data: "feedback" });
  m.createFeedback.mockResolvedValue({ createdAt: new Date("2026-12-10T09:00:00Z") });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("POST /api/ai-feedback", () => {
  it("returns the auth error and calls no model when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await POST(getRequest())).status).toBe(401);
    expect(m.generate).not.toHaveBeenCalled();
  });

  it("calls no model once the user is over the limit", async () => {
    m.limitAi.mockResolvedValue(new Response(null, { status: 429 }));
    expect((await POST(getRequest())).status).toBe(429);
    expect(m.generate).not.toHaveBeenCalled();
  });

  it("gives the request back when the AI is unavailable", async () => {
    m.generate.mockResolvedValue({ ok: false, refund: true, response: new Response(null, { status: 503 }) });
    expect((await POST(getRequest())).status).toBe(503);
    expect(m.refundAi).toHaveBeenCalledWith(TEST_USER_ID);
  });

  it("uses OpenRouter's answer when it is set up, without calling Gemini", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "or-key");
    m.openRouter.mockResolvedValue("from deepseek");
    expect(await (await POST(getRequest())).json()).toMatchObject({ message: "from deepseek" });
    expect(m.generate).not.toHaveBeenCalled();
  });

  it("turns to Gemini with the time that is left when OpenRouter fails", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "or-key");
    m.openRouter.mockImplementation(async () => {
      vi.setSystemTime(Date.now() + 25_000);
      return null;
    });
    expect(await (await POST(getRequest())).json()).toMatchObject({ message: "feedback" });
    const [, , , , models, timeLeft] = m.generate.mock.calls[0];
    expect(models[0]).toBe("gemini-3.5-flash-lite");
    expect(timeLeft).toBe(25_000);
  });

  it("builds history only from past sessions with a completed set", async () => {
    await POST(getRequest());
    const historyQuery = m.findManySessions.mock.calls.find(([q]) => q.take)![0];
    expect(historyQuery.where).toEqual({
      userId: TEST_USER_ID,
      date: { lt: day("2026-12-10") },
      exerciseLogs: { some: { sets: { some: { completed: true } } } },
    });
    expect(historyQuery.include.exerciseLogs.include.sets.where).toEqual({ completed: true });
  });

  it("reads every gym day up to today, for the weekly goal and the streak", async () => {
    await POST(getRequest());
    const gymDayQuery = m.findManySessions.mock.calls.find(([q]) => q.select)![0];
    expect(gymDayQuery.where.date).toEqual({ lte: day("2026-12-10") });
  });

  it("counts gym days over the 28 days before today", async () => {
    m.findManySessions.mockImplementation(async (q) =>
      q.select
        ? [
            { date: day("2026-11-05") }, // before the window
            { date: day("2026-11-20") },
            { date: day("2026-12-09") },
            { date: day("2026-12-10") }, // today is not "before today"
          ]
        : [],
    );
    await POST(getRequest());
    expect(m.generate.mock.calls[0][1]).toContain("Gym days in the last 28 days (before today): 2");
  });

  it("tells the coach where the week and streak stand", async () => {
    // Thursday Dec 10: this week is Sunday Dec 6 on. 2 gym days in it, goal 4.
    m.findGoalForWeek.mockResolvedValue(() => 4);
    m.findManySessions.mockImplementation(async (q) =>
      q.select ? [{ date: day("2026-12-07") }, { date: day("2026-12-09") }] : [],
    );
    await POST(getRequest());
    const prompt: string = m.generate.mock.calls[0][1];
    expect(prompt).toContain("Weekly goal: 4 workouts a week. Done this week: 2. 2 more needed, 3 days left this week.");
  });

  it("includes PRs from the window with the all-time best as the baseline", async () => {
    const row = (weight: number, reps: number, date: string) => ({
      weight,
      reps,
      exerciseLog: { exercise: { id: "bench", name: "Bench" }, session: { date: day(date) } },
    });
    m.findManySets.mockResolvedValue([
      row(130, 5, "2026-09-01"), // baseline long before the window
      row(135, 5, "2026-12-08"), // PR in the window
    ]);
    await POST(getRequest());
    expect(m.generate.mock.calls[0][1]).toContain("- 2026-12-08 Bench: 135lb, up from 130lb");
  });

  it("starts an exercise goal's pace from the best result before its start day", async () => {
    const row = (weight: number, reps: number, date: string, id = "bench") => ({
      weight,
      reps,
      exerciseLog: { exercise: { id, name: id }, session: { date: day(date) } },
    });
    m.findManySets.mockResolvedValue([
      row(150, 5, "2026-10-01"),
      row(160, 3, "2026-10-20"), // best before the start day
      row(300, 1, "2026-10-21", "squat"), // another lift
      row(170, 3, "2026-12-01"), // after the start day
    ]);
    m.loadGoals.mockResolvedValue([
      {
        type: "EXERCISE",
        exerciseId: "bench",
        metric: "WEIGHT",
        targetValue: 180,
        currentValue: 170,
        startValue: null,
        startDate: "2026-11-10",
        deadline: "2026-12-10",
        unit: "lb",
        exerciseName: "Bench",
        measurementLabel: null,
        measurementKey: null,
      },
    ]);
    await POST(fromLocalDate(getRequest(), "2026-11-25"));
    expect(m.generate.mock.calls[0][1]).toContain(
      "on pace: 50% of the way from 160 lb with 50% of the time gone",
    );
  });

  it("sends the built prompt and saves the reply", async () => {
    m.findManyCategories.mockResolvedValue([
      { key: "weight", label: "Weight" },
      { key: "chest", label: "Chest" },
    ]);
    m.loadGoals.mockResolvedValue([
      {
        type: "MEASUREMENT",
        metric: "VALUE",
        targetValue: 70,
        currentValue: 71.1,
        startValue: 75,
        deadline: null,
        unit: "kg",
        exerciseName: null,
        measurementLabel: "Weight",
        measurementKey: "weight",
      },
    ]);
    m.findManyMeasurements.mockResolvedValue([
      { type: "weight", date: day("2026-12-05"), value: 71.1, unit: "kg" },
      { type: "chest", date: day("2026-04-27"), value: 84.5, unit: "cm" },
    ]);

    const res = await POST(getRequest());

    expect(await res.json()).toEqual({ message: "feedback", createdAt: "2026-12-10T09:00:00.000Z" });
    const [, prompt, , system, models] = m.generate.mock.calls[0] as [string, string, number, string, string[]];
    expect(models[0]).toBe("gemini-3.8-flash");
    expect(prompt).toContain("Today is 2026-12-10, Thursday.");
    expect(prompt).not.toContain("GainChain AI Coach");
    expect(system).toContain("GainChain AI Coach");
    expect(prompt).toContain("Weight (last logged 5 days ago):\n  2026-12-05: 71.1 kg");
    // Chest has no goal, so its readings stay out.
    expect(prompt).not.toContain("84.5");
    expect(m.createFeedback).toHaveBeenCalledWith({ data: { userId: TEST_USER_ID, message: "feedback" } });
  });

  it("leaves out goals reached more than a week ago", async () => {
    const goal = (name: string, reachedAt: string | null) => ({
      type: "EXERCISE",
      exerciseId: name,
      metric: "REPS",
      targetValue: 10,
      currentValue: reachedAt ? 10 : 5,
      startValue: null,
      startDate: "2026-10-01",
      deadline: null,
      unit: "reps",
      exerciseName: name,
      measurementLabel: null,
      measurementKey: null,
      reachedAt,
    });
    m.loadGoals.mockResolvedValue([goal("Dips", "2026-12-02"), goal("Curl", "2026-12-03"), goal("Row", null)]);

    await POST(getRequest());

    const prompt: string = m.generate.mock.calls[0][1];
    expect(prompt).not.toContain("Dips reps");
    expect(prompt).toContain("Curl reps: now 10 reps, target 10 reps (REACHED on 2026-12-03)");
    expect(prompt).toContain("Row reps");
  });

  it("sends the user's focus and every measurement, since the focus may be about any", async () => {
    m.findUser.mockResolvedValue({ focus: "Bring my waist down, keep muscle." });
    m.findManyCategories.mockResolvedValue([{ key: "waist", label: "Waist" }]);
    m.findManyMeasurements.mockResolvedValue([{ type: "waist", date: day("2026-12-05"), value: 87.5, unit: "cm" }]);

    await POST(getRequest());

    const [, prompt, , system] = m.generate.mock.calls[0] as [string, string, number, string];
    expect(prompt).toContain("## User's Focus (their own words)\nBring my waist down, keep muscle.");
    expect(prompt).toContain("Waist (last logged 5 days ago):\n  2026-12-05: 87.5 cm");
    expect(system).toContain("User's Focus");
  });

  it("takes today from the browser's date", async () => {
    await POST(fromLocalDate(getRequest(), "2026-12-09"));
    const historyQuery = m.findManySessions.mock.calls.find(([q]) => q.take)![0];
    expect(historyQuery.where.date).toEqual({ lt: day("2026-12-09") });
    expect(m.generate.mock.calls[0][1]).toContain("Today is 2026-12-09, Wednesday.");
  });
});
