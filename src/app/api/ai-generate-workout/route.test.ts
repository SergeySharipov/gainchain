import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { jsonRequest, signedIn } from "../../../../test/route-helpers";

const m = vi.hoisted(() => ({ requireAuth: vi.fn(), findMany: vi.fn(), generateJson: vi.fn(), rateLimit: vi.fn(), refundRateLimit: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit, refundRateLimit: m.refundRateLimit }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({ prisma: { exercise: { findMany: m.findMany } } }));
vi.mock("@/lib/ai-generate", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai-generate")>()),
  generateJsonWithFallback: m.generateJson,
}));

import { POST } from "./route";

const post = (body: unknown = { prompt: "chest day" }) => POST(jsonRequest(body));

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.requireAuth.mockResolvedValue(signedIn());
  m.rateLimit.mockResolvedValue(null);
  m.findMany.mockResolvedValue([{ id: "e1", name: "Bench Press", muscleGroup: "CHEST" }]);
});

describe("POST /api/ai-generate-workout", () => {
  it("returns the cleaned-up plan", async () => {
    m.generateJson.mockResolvedValue({
      ok: true,
      data: { exercises: [{ exerciseId: "e1", sets: [{ weight: 135, reps: 8 }] }, { exerciseId: "gone", sets: [] }] },
    });
    const res = await post();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      exercises: [{ exerciseId: "e1", name: "Bench Press", muscleGroup: "CHEST", sets: [{ weight: 135, reps: 8 }] }],
    });
  });

  it.each([[{}], [[]], [{ workout: [] }], [null]])(
    "answers a reply shaped %j with the generation error instead of crashing",
    async (data) => {
      m.generateJson.mockResolvedValue({ ok: true, data });
      const res = await post();
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ error: "Failed to generate. Please try again." });
    },
  );

  it.each([
    [{}, "Prompt is required"],
    [{ prompt: "  " }, "Prompt is required"],
    [{ prompt: "<>" }, "Prompt is required"],
    [{ prompt: 5 }, "Prompt is required"],
    ["{not json", "Request body must be JSON"],
  ])("rejects %j without using up a request", async (body, error) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error });
    expect(m.rateLimit).not.toHaveBeenCalled();
  });

  it("cuts a long prompt to 500 characters instead of refusing it", async () => {
    m.generateJson.mockResolvedValue({ ok: true, data: { exercises: [{ exerciseId: "e1", sets: [{ weight: 1, reps: 1 }] }] } });
    expect((await post({ prompt: "x".repeat(600) })).status).toBe(200);
    expect(m.generateJson.mock.calls[0][1]).toMatch(/User request: x{500}$/);
  });

  it("calls no model once the user is over the limit", async () => {
    m.rateLimit.mockResolvedValue(NextResponse.json({ error: "Too many" }, { status: 429 }));
    expect((await post()).status).toBe(429);
    expect(m.generateJson).not.toHaveBeenCalled();
  });

  it("passes a model failure through and gives the request back", async () => {
    m.generateJson.mockResolvedValue({ ok: false, refund: true, response: NextResponse.json({ error: "quota_exceeded" }, { status: 429 }) });
    expect((await post()).status).toBe(429);
    expect(m.refundRateLimit).toHaveBeenCalledTimes(1);
  });
});
