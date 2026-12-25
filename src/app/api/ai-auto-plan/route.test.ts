import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { signedIn, TEST_USER_ID } from "../../../../test/route-helpers";

const m = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  findUser: vi.fn(),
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
    workoutSession: { findMany: m.findSessions },
    exercise: { findMany: m.findExercises },
  },
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit, refundRateLimit: m.refundRateLimit }));
vi.mock("@/lib/ai-generate", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai-generate")>()),
  generateJsonWithFallback: m.generateJson,
}));

import { POST } from "./route";

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  m.requireAuth.mockResolvedValue(signedIn());
  m.rateLimit.mockResolvedValue(null);
  m.findUser.mockResolvedValue({ focus: null });
  m.findSessions.mockResolvedValue([]);
  m.findExercises.mockResolvedValue([{ id: "e1", name: "Bench Press", muscleGroup: "CHEST" }]);
});

describe("POST /api/ai-auto-plan", () => {
  it("counts a plan toward the user's AI limit", async () => {
    m.generateJson.mockResolvedValue({
      ok: true,
      data: { exercises: [{ exerciseId: "e1", sets: [{ weight: 135, reps: 8 }] }] },
    });
    expect((await POST()).status).toBe(200);
    expect(m.rateLimit).toHaveBeenCalledWith("AI", TEST_USER_ID);
    expect(m.refundRateLimit).not.toHaveBeenCalled();
  });

  it("plans for the user's focus, in its order", async () => {
    m.findUser.mockResolvedValue({ focus: "Get stronger\nLose fat" });
    m.generateJson.mockResolvedValue({ ok: true, data: { exercises: [{ exerciseId: "e1", sets: [{ weight: 135, reps: 5 }] }] } });
    await POST();
    const prompt = m.generateJson.mock.lastCall![1];
    expect(prompt).toContain("User's focus (their own words):\nGet stronger\nLose fat");
    expect(prompt).toContain("in order of importance");
    expect(prompt).not.toContain("hypertrophy");
  });

  it("plans for muscle gain when no focus is written", async () => {
    m.generateJson.mockResolvedValue({ ok: true, data: { exercises: [{ exerciseId: "e1", sets: [{ weight: 135, reps: 8 }] }] } });
    await POST();
    const prompt = m.generateJson.mock.lastCall![1];
    expect(prompt).toContain("optimized for hypertrophy");
    expect(prompt).not.toContain("User's focus");
  });

  it("calls no model once the user is over the limit", async () => {
    m.rateLimit.mockResolvedValue(NextResponse.json({ error: "Too many" }, { status: 429 }));
    expect((await POST()).status).toBe(429);
    expect(m.generateJson).not.toHaveBeenCalled();
  });

  it("gives the request back when the AI is unavailable", async () => {
    m.generateJson.mockResolvedValue({ ok: false, refund: true, response: NextResponse.json({}, { status: 503 }) });
    expect((await POST()).status).toBe(503);
    expect(m.refundRateLimit).toHaveBeenCalledWith("AI", TEST_USER_ID);
  });
});
