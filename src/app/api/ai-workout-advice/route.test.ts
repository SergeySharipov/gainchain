import { beforeEach, describe, expect, it, vi } from "vitest";
import { day, fromLocalDate, jsonRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../test/route-helpers";

const m = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  findUser: vi.fn(),
  findSession: vi.fn(),
  findSessions: vi.fn(),
  findExercises: vi.fn(),
  generateJson: vi.fn(),
  rateLimit: vi.fn(),
  refundRateLimit: vi.fn(),
}));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: m.findUser },
    workoutSession: { findFirst: m.findSession, findMany: m.findSessions },
    exercise: { findMany: m.findExercises },
  },
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit, refundRateLimit: m.refundRateLimit }));
vi.mock("@/lib/ai-generate", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai-generate")>()),
  generateJsonWithFallback: m.generateJson,
}));

import { POST } from "./route";

const exercise = (id: string, name: string, loadType = "TOTAL") => ({
  id,
  name,
  muscleGroup: "CHEST",
  isTimeBased: false,
  loadType,
});
const bench = exercise("bench", "Barbell Bench Press");
const incline = exercise("incline", "Incline Dumbbell Press", "PER_DUMBBELL");
const fly = exercise("fly", "Low-to-High Cable Fly");
const dips = exercise("dips", "Chest Dips");
const pecDec = exercise("pec", "Pec Dec");

const set = (weight: number, reps: number, difficulty: string | null) => ({
  weight,
  reps,
  difficulty,
  completed: difficulty != null,
});
const log = (ex: typeof bench, sets: ReturnType<typeof set>[]) => ({ exerciseId: ex.id, exercise: ex, sets });

const ask = (body: unknown = { date: "2026-12-10", question: "Did I cover all of my chest?" }) =>
  POST(fromLocalDate(jsonRequest(body), "2026-12-10"));
const suggest = (...ids: string[]) =>
  m.generateJson.mockResolvedValue({
    ok: true,
    data: { answer: "Add one.", exercises: ids.map((exerciseId) => ({ exerciseId, sets: [{ weight: 30, reps: 12 }] })) },
  });

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  m.requireAuth.mockResolvedValue(signedIn());
  m.rateLimit.mockResolvedValue(null);
  m.findUser.mockResolvedValue({ focus: null });
  m.findSession.mockResolvedValue({
    exerciseLogs: [
      log(bench, [set(95, 10, "WARMUP"), set(185, 5, "HARD"), set(185, 5, null)]),
      log(incline, [set(60, 10, null)]),
      log(pecDec, []),
    ],
  });
  m.findSessions.mockResolvedValue([]);
  m.findExercises.mockResolvedValue([bench, incline, fly, dips, pecDec]);
  m.generateJson.mockResolvedValue({ ok: true, data: { answer: "Yes.", exercises: [] } });
});

describe("POST /api/ai-workout-advice", () => {
  it("returns the auth error and calls no model when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await ask()).status).toBe(401);
    expect(m.generateJson).not.toHaveBeenCalled();
  });

  it.each([
    { date: "2026-12-10", question: "  " },
    { date: "2026-12-10" },
    { date: "2026-12-10", question: "x".repeat(301) },
    { date: "2026-02-31", question: "Enough?" },
  ])("refuses bad input without using up a request: %j", async (body) => {
    expect((await ask(body)).status).toBe(400);
    expect(m.rateLimit).not.toHaveBeenCalled();
  });

  it("calls no model once the user is over the limit", async () => {
    m.rateLimit.mockResolvedValue(new Response(null, { status: 429 }));
    expect((await ask()).status).toBe(429);
    expect(m.generateJson).not.toHaveBeenCalled();
  });

  it("gives the request back when the AI is unavailable", async () => {
    m.generateJson.mockResolvedValue({ ok: false, refund: true, response: new Response(null, { status: 503 }) });
    expect((await ask()).status).toBe(503);
    expect(m.refundRateLimit).toHaveBeenCalledWith("AI", TEST_USER_ID);
  });

  it("tells done sets from planned ones", async () => {
    await ask();
    const prompt: string = m.generateJson.mock.lastCall![1];
    expect(prompt).toContain("## This workout (today)");
    expect(prompt).toContain(
      "- Barbell Bench Press (CHEST): done: 95lb×10 (warmup), 185lb×5 (hard); still planned: 185lb×5",
    );
    expect(prompt).toContain(
      "- Incline Dumbbell Press (CHEST; lb per dumbbell): done: nothing yet; still planned: 60lb×10",
    );
    expect(prompt).toContain("- Pec Dec (CHEST): done: nothing yet; still planned: sets not chosen");
    expect(prompt).toContain("## The user's question\nDid I cover all of my chest?");
  });

  it("reads only the user's own sessions, up to the day asked about", async () => {
    m.findSessions.mockResolvedValue([
      { date: day("2026-12-08"), exerciseLogs: [log(dips, [set(0, 12, "NORMAL")])] },
    ]);
    m.findUser.mockResolvedValue({ focus: "Get stronger" });
    await ask();
    expect(m.findSession.mock.lastCall![0].where).toEqual({ userId: TEST_USER_ID, date: day("2026-12-10") });
    expect(m.findSessions.mock.lastCall![0].where).toMatchObject({
      userId: TEST_USER_ID,
      date: { lt: day("2026-12-10") },
    });
    const prompt: string = m.generateJson.mock.lastCall![1];
    expect(prompt).toContain("2 days before:\n  - Chest Dips (CHEST): 12 reps");
    expect(prompt).toContain("Get stronger");
  });

  it("says when the workout is planned for a later day", async () => {
    await ask({ date: "2026-12-12", question: "Enough?" });
    expect(m.generateJson.mock.lastCall![1]).toContain("## This workout (planned for 2026-12-12)");
  });

  it("offers known exercises that aren't in the workout yet, each once", async () => {
    suggest("bench", "made-up", "fly", "fly", "dips");
    const body = await (await ask()).json();
    expect(body.answer).toBe("Add one.");
    expect(body.exercises.map((e: { name: string }) => e.name)).toEqual(["Low-to-High Cable Fly", "Chest Dips"]);
    expect(body.exercises[0].sets).toEqual([{ weight: 30, reps: 12 }]);
  });

  it("keeps an answer that comes without an exercise list", async () => {
    m.generateJson.mockResolvedValue({ ok: true, data: { answer: "All covered." } });
    expect(await (await ask()).json()).toEqual({ answer: "All covered.", exercises: [] });
  });

  it("reports a reply with no answer as a failed generation", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    m.generateJson.mockResolvedValue({ ok: true, data: { exercises: [] } });
    expect((await ask()).status).toBe(500);
  });
});
