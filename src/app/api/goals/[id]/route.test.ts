import { beforeEach, describe, expect, it, vi } from "vitest";
import { day, jsonRequest, params, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const m = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  findUnique: vi.fn(),
  update: vi.fn(),
  del: vi.fn(),
}));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: { goal: { findUnique: m.findUnique, update: m.update, delete: m.del } },
}));

import { DELETE, PATCH } from "./route";

const ctx = params({ id: "g1" });
const patch = (body: unknown) => PATCH(jsonRequest(body, "PATCH"), ctx);

beforeEach(() => {
  m.requireAuth.mockResolvedValue(signedIn());
  m.findUnique.mockResolvedValue({ id: "g1", userId: TEST_USER_ID });
  m.update.mockResolvedValue({ id: "g1" });
});

describe.each([
  ["PATCH", () => patch({ targetValue: 1 })],
  ["DELETE", () => DELETE(jsonRequest({}, "DELETE"), ctx)],
])("%s /api/goals/[id] access control", (_name, call) => {
  it("returns the auth error and touches nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await call()).status).toBe(401);
    expect(m.findUnique).not.toHaveBeenCalled();
  });

  it("returns 404 for a goal that does not exist", async () => {
    m.findUnique.mockResolvedValue(null);
    expect((await call()).status).toBe(404);
    expect(m.update).not.toHaveBeenCalled();
    expect(m.del).not.toHaveBeenCalled();
  });

  it("returns 404, not 403, for another user's goal and leaves it alone", async () => {
    m.findUnique.mockResolvedValue({ id: "g1", userId: "someone-else" });
    const res = await call();
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not found" });
    expect(m.update).not.toHaveBeenCalled();
    expect(m.del).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/goals/[id]", () => {
  it("updates only the fields that were sent", async () => {
    const res = await patch({ targetValue: "250" });
    expect(await res.json()).toEqual({ id: "g1" });
    expect(m.update).toHaveBeenCalledWith({ where: { id: "g1" }, data: { targetValue: 250 } });
  });

  it("sets and clears the deadline", async () => {
    await patch({ deadline: "2027-02-01" });
    expect(m.update.mock.calls[0][0].data).toEqual({ deadline: day("2027-02-01") });
    await patch({ deadline: null });
    expect(m.update.mock.calls[1][0].data).toEqual({ deadline: null });
    await patch({ deadline: "" });
    expect(m.update.mock.calls[2][0].data).toEqual({ deadline: null });
  });

  it("updates metric, exercise and measurement key, clearing them on null", async () => {
    await patch({ metric: "REPS", exerciseId: "ex2", measurementKey: null });
    expect(m.update.mock.calls[0][0].data).toEqual({ metric: "REPS", exerciseId: "ex2", measurementKey: null });
  });

  it("cannot reassign the owner or id", async () => {
    await patch({ userId: "attacker", id: "other", targetValue: 5 });
    expect(m.update.mock.calls[0][0].data).toEqual({ targetValue: 5 });
  });
});

describe("DELETE /api/goals/[id]", () => {
  it("deletes the user's goal and returns 204", async () => {
    const res = await DELETE(jsonRequest({}, "DELETE"), ctx);
    expect(res.status).toBe(204);
    expect(m.del).toHaveBeenCalledWith({ where: { id: "g1" } });
  });
});
