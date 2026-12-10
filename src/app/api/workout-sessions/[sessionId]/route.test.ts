import { beforeEach, describe, expect, it, vi } from "vitest";
import { getRequest, jsonRequest, params, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const m = vi.hoisted(() => ({ requireAuth: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: { workoutSession: { findFirst: m.findFirst, updateMany: m.updateMany, deleteMany: m.deleteMany } },
}));

import { DELETE, GET, PATCH } from "./route";

const ctx = params({ sessionId: "s1" });

beforeEach(() => m.requireAuth.mockResolvedValue(signedIn()));

describe.each([
  ["GET", () => GET(getRequest(), ctx)],
  ["PATCH", () => PATCH(jsonRequest({ duration: 1 }, "PATCH"), ctx)],
  ["DELETE", () => DELETE(getRequest(), ctx)],
])("%s /api/workout-sessions/[sessionId]", (_name, call) => {
  it("returns the auth error and touches nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await call()).status).toBe(401);
    expect(m.findFirst).not.toHaveBeenCalled();
    expect(m.updateMany).not.toHaveBeenCalled();
    expect(m.deleteMany).not.toHaveBeenCalled();
  });
});

describe("GET", () => {
  it("scopes the lookup to the user, so another user's session is a 404", async () => {
    m.findFirst.mockResolvedValue(null);
    const res = await GET(getRequest(), ctx);
    expect(res.status).toBe(404);
    expect(m.findFirst.mock.calls[0][0].where).toEqual({ id: "s1", userId: TEST_USER_ID });
  });

  it("returns the session", async () => {
    m.findFirst.mockResolvedValue({ id: "s1" });
    expect(await (await GET(getRequest(), ctx)).json()).toEqual({ id: "s1" });
  });
});

describe("PATCH", () => {
  beforeEach(() => m.updateMany.mockResolvedValue({ count: 1 }));

  it("scopes the update to the user", async () => {
    await PATCH(jsonRequest({ duration: 3600 }, "PATCH"), ctx);
    expect(m.updateMany.mock.calls[0][0].where).toEqual({ id: "s1", userId: TEST_USER_ID });
  });

  it("only writes whitelisted fields", async () => {
    await PATCH(
      jsonRequest(
        { duration: 3600, attended: true, completedAt: "2026-12-09T20:00:00Z", userId: "attacker", date: "2020-01-01", id: "x" },
        "PATCH",
      ),
      ctx,
    );
    expect(m.updateMany.mock.calls[0][0].data).toEqual({
      duration: 3600,
      attended: true,
      completedAt: "2026-12-09T20:00:00Z",
    });
  });

  it("allows null to clear completedAt and duration", async () => {
    await PATCH(jsonRequest({ completedAt: null, duration: null }, "PATCH"), ctx);
    expect(m.updateMany.mock.calls[0][0].data).toEqual({ completedAt: null, duration: null });
  });

  it.each([
    ["a non-boolean attended", { attended: "true" }],
    ["a fractional duration", { duration: 1.5 }],
    ["a negative duration", { duration: -1 }],
    ["a completedAt that isn't a time", { completedAt: "yesterday" }],
  ])("rejects %s with 400 and changes nothing", async (_label, body) => {
    expect((await PATCH(jsonRequest(body, "PATCH"), ctx)).status).toBe(400);
    expect(m.updateMany).not.toHaveBeenCalled();
  });
});

describe("DELETE", () => {
  it("scopes the delete to the user", async () => {
    const res = await DELETE(getRequest(), ctx);
    expect(await res.json()).toEqual({ ok: true });
    expect(m.deleteMany).toHaveBeenCalledWith({ where: { id: "s1", userId: TEST_USER_ID } });
  });
});
