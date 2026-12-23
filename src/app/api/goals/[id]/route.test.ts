import { beforeEach, describe, expect, it, vi } from "vitest";
import { day, fromLocalDate, jsonRequest, params, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const m = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  findUnique: vi.fn(),
  update: vi.fn(),
  del: vi.fn(),
  exerciseFindUnique: vi.fn(),
  categoryFindUnique: vi.fn(),
}));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    goal: { findUnique: m.findUnique, update: m.update, deleteMany: m.del },
    exercise: { findUnique: m.exerciseFindUnique },
    measurementCategory: { findUnique: m.categoryFindUnique },
  },
}));

import { DELETE, PATCH } from "./route";

const ctx = params({ id: "g1" });
const patch = (body: unknown) => PATCH(fromLocalDate(jsonRequest(body, "PATCH"), "2026-12-09"), ctx);

beforeEach(() => {
  m.requireAuth.mockResolvedValue(signedIn());
  m.findUnique.mockResolvedValue({ id: "g1", userId: TEST_USER_ID, type: "EXERCISE" });
  m.update.mockResolvedValue({ id: "g1" });
  m.exerciseFindUnique.mockResolvedValue({ id: "ex2" });
  m.categoryFindUnique.mockResolvedValue({ id: "cat1" });
});

describe("PATCH /api/goals/[id] access control", () => {
  const call = () => patch({ targetValue: 1 });

  it("returns the auth error and touches nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await call()).status).toBe(401);
    expect(m.findUnique).not.toHaveBeenCalled();
  });

  it("returns 404 for a goal that does not exist", async () => {
    m.findUnique.mockResolvedValue(null);
    expect((await call()).status).toBe(404);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("returns 404, not 403, for another user's goal and leaves it alone", async () => {
    m.findUnique.mockResolvedValue({ id: "g1", userId: "someone-else" });
    const res = await call();
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not found" });
    expect(m.update).not.toHaveBeenCalled();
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

  it("rejects a new deadline that has passed, but keeps an overdue goal's own", async () => {
    m.findUnique.mockResolvedValue({
      id: "g1", userId: TEST_USER_ID, type: "EXERCISE", deadline: day("2026-12-01"),
    });
    expect((await patch({ deadline: "2026-12-02" })).status).toBe(400);
    expect(m.update).not.toHaveBeenCalled();
    expect((await patch({ targetValue: 5, deadline: "2026-12-01" })).status).toBe(200);
    expect((await patch({ deadline: "2026-12-09" })).status).toBe(200);
  });

  it("updates the metric and exercise of an exercise goal", async () => {
    await patch({ metric: "REPS", exerciseId: "ex2", measurementKey: null });
    expect(m.update.mock.calls[0][0].data).toEqual({ metric: "REPS", exerciseId: "ex2", measurementKey: null });
  });

  it("updates the measurement of a measurement goal, if the user has that category", async () => {
    m.findUnique.mockResolvedValue({ id: "g1", userId: TEST_USER_ID, type: "MEASUREMENT" });
    await patch({ measurementKey: "waist" });
    expect(m.update.mock.calls[0][0].data).toEqual({ measurementKey: "waist" });
    m.categoryFindUnique.mockResolvedValue(null);
    expect((await patch({ measurementKey: "neck" })).status).toBe(400);
  });

  it.each([
    ["an unknown metric", { metric: "FOO" }],
    ["a metric of the other kind", { metric: "VALUE" }],
    ["clearing the exercise it tracks", { exerciseId: null }],
    ["a target that isn't a number", { targetValue: "lots" }],
    ["a bad deadline", { deadline: "soon" }],
  ])("rejects %s with 400 and changes nothing", async (_label, body) => {
    expect((await patch(body)).status).toBe(400);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("rejects an exercise that doesn't exist", async () => {
    m.exerciseFindUnique.mockResolvedValue(null);
    const res = await patch({ exerciseId: "ghost" });
    expect(await res.json()).toEqual({ error: "Unknown exercise" });
    expect(m.update).not.toHaveBeenCalled();
  });

  it("cannot reassign the owner or id", async () => {
    await patch({ userId: "attacker", id: "other", targetValue: 5 });
    expect(m.update.mock.calls[0][0].data).toEqual({ targetValue: 5 });
  });
});

describe("DELETE /api/goals/[id]", () => {
  const call = () => DELETE(jsonRequest({}, "DELETE"), ctx);

  it("returns the auth error and deletes nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await call()).status).toBe(401);
    expect(m.del).not.toHaveBeenCalled();
  });

  it("deletes only the user's own goal and returns 204", async () => {
    m.del.mockResolvedValue({ count: 1 });
    expect((await call()).status).toBe(204);
    expect(m.del).toHaveBeenCalledWith({ where: { id: "g1", userId: TEST_USER_ID } });
  });

  it("returns 404 for a goal that is gone or someone else's", async () => {
    m.del.mockResolvedValue({ count: 0 });
    const res = await call();
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not found" });
  });
});
