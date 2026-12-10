import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { day, fromLocalDate, getRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../test/route-helpers";

const m = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  generate: vi.fn(),
  findFirstSession: vi.fn(),
  findManySessions: vi.fn(),
  findManyCategories: vi.fn(),
  findManyMeasurements: vi.fn(),
  createFeedback: vi.fn(),
}));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/ai-generate", () => ({ generateTextWithFallback: m.generate }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    workoutSession: { findFirst: m.findFirstSession, findMany: m.findManySessions },
    measurementCategory: { findMany: m.findManyCategories },
    bodyMeasurement: { findMany: m.findManyMeasurements },
    aiFeedback: { create: m.createFeedback },
  },
}));

import { POST } from "./route";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 9) });
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  m.requireAuth.mockResolvedValue(signedIn());
  m.findFirstSession.mockResolvedValue(null);
  m.findManySessions.mockResolvedValue([]);
  m.findManyCategories.mockResolvedValue([]);
  m.findManyMeasurements.mockResolvedValue([]);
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

  it("counts gym days over the 28 days before today", async () => {
    await POST(getRequest());
    const freqQuery = m.findManySessions.mock.calls.find(([q]) => q.select)![0];
    expect(freqQuery.where.date).toEqual({ gte: day("2026-11-12"), lt: day("2026-12-10") });
  });

  it("sends the built prompt and saves the reply", async () => {
    m.findManyCategories.mockResolvedValue([{ key: "weight", label: "Weight" }]);
    m.findManyMeasurements.mockResolvedValue([
      { type: "weight", date: day("2026-12-05"), value: 71.1, unit: "kg" },
      { type: "waist", date: day("2026-04-27"), value: 84.5, unit: "cm" },
    ]);

    const res = await POST(getRequest());

    expect(await res.json()).toEqual({ message: "feedback", createdAt: "2026-12-10T09:00:00.000Z" });
    const prompt: string = m.generate.mock.calls[0][1];
    expect(prompt).toContain("Today is 2026-12-10.");
    expect(prompt).toContain("Weight (last logged 5 days ago):\n  2026-12-05: 71.1 kg");
    expect(prompt).not.toContain("84.5");
    expect(m.createFeedback).toHaveBeenCalledWith({ data: { userId: TEST_USER_ID, message: "feedback" } });
  });

  it("takes today from the browser's date", async () => {
    await POST(fromLocalDate(getRequest(), "2026-12-09"));
    const historyQuery = m.findManySessions.mock.calls.find(([q]) => q.take)![0];
    expect(historyQuery.where.date).toEqual({ lt: day("2026-12-09") });
    expect(m.generate.mock.calls[0][1]).toContain("Today is 2026-12-09.");
  });
});
