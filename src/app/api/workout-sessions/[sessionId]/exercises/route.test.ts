import { beforeEach, describe, expect, it, vi } from "vitest";
import { day, jsonRequest, params, signedIn, signedOut, TEST_USER_ID } from "../../../../../../test/route-helpers";

const m = vi.hoisted(() => {
  const tx = {
    exerciseLog: { create: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn() },
    exerciseSet: { createMany: vi.fn() },
  };
  return {
    tx,
    requireAuth: vi.fn(),
    sessionFindFirst: vi.fn(),
    logFindFirst: vi.fn(),
    logCount: vi.fn(),
    transaction: vi.fn(),
  };
});
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    workoutSession: { findFirst: m.sessionFindFirst },
    exerciseLog: { findFirst: m.logFindFirst, count: m.logCount },
    $transaction: m.transaction,
  },
}));

import { PATCH, POST } from "./route";

const ctx = params({ sessionId: "s1" });
const post = (body: unknown) => POST(jsonRequest(body), ctx);
const reorder = (body: unknown) => PATCH(jsonRequest(body, "PATCH"), ctx);

beforeEach(() => {
  m.requireAuth.mockResolvedValue(signedIn());
  m.sessionFindFirst.mockResolvedValue({ id: "s1", userId: TEST_USER_ID, date: day("2026-12-09") });
  m.transaction.mockImplementation(async (fn) => fn(m.tx));
  m.tx.exerciseLog.create.mockResolvedValue({ id: "log-new" });
  m.tx.exerciseLog.findUniqueOrThrow.mockResolvedValue({ id: "log-new", sets: [] });
});

describe("POST /api/workout-sessions/[sessionId]/exercises", () => {
  beforeEach(() => m.logFindFirst.mockResolvedValue(null));

  it("returns the auth error and creates nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await post({ exerciseId: "e1" })).status).toBe(401);
    expect(m.sessionFindFirst).not.toHaveBeenCalled();
  });

  it("returns 404 for a session the user does not own, before creating anything", async () => {
    m.sessionFindFirst.mockResolvedValue(null);
    const res = await post({ exerciseId: "e1" });
    expect(res.status).toBe(404);
    expect(m.sessionFindFirst.mock.calls[0][0].where).toEqual({ id: "s1", userId: TEST_USER_ID });
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it("puts the first exercise at order 0", async () => {
    const res = await post({ exerciseId: "e1" }); // no log found for max order either
    expect(res.status).toBe(201);
    expect(m.tx.exerciseLog.create).toHaveBeenCalledWith({ data: { sessionId: "s1", exerciseId: "e1", order: 0 } });
  });

  it("appends after the highest existing order", async () => {
    m.logFindFirst.mockResolvedValueOnce({ order: 4 }).mockResolvedValueOnce(null);
    await post({ exerciseId: "e1" });
    expect(m.tx.exerciseLog.create.mock.calls[0][0].data.order).toBe(5);
  });

  it("looks up previous sets only from the user's earlier sessions", async () => {
    await post({ exerciseId: "e1", addTemplateSets: true });
    const where = m.logFindFirst.mock.calls[1][0].where;
    expect(where.exerciseId).toBe("e1");
    expect(where.session).toEqual({ userId: TEST_USER_ID, date: { lt: day("2026-12-09") } });
  });

  it("copies the last session's weights and reps as planned sets when asked", async () => {
    m.logFindFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ sets: [{ weight: 100, reps: 8 }, { weight: 110, reps: 6 }] });
    await post({ exerciseId: "e1", addTemplateSets: true });

    const { data } = m.tx.exerciseSet.createMany.mock.calls[0][0];
    expect(data).toHaveLength(2);
    expect(data[0]).toMatchObject({ exerciseLogId: "log-new", setNumber: 1, weight: 100, reps: 8, completed: false, difficulty: null });
    expect(data[1]).toMatchObject({ setNumber: 2, weight: 110, reps: 6, completed: false });
  });

  it("does not copy sets unless asked, or when there is no history", async () => {
    m.logFindFirst.mockResolvedValue({ sets: [{ weight: 100, reps: 8 }] });
    await post({ exerciseId: "e1" });
    expect(m.tx.exerciseSet.createMany).not.toHaveBeenCalled();

    m.logFindFirst.mockResolvedValue(null);
    await post({ exerciseId: "e1", addTemplateSets: true });
    expect(m.tx.exerciseSet.createMany).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/workout-sessions/[sessionId]/exercises (reorder)", () => {
  beforeEach(() => {
    m.tx.exerciseLog.update.mockResolvedValue({});
    // By default every id sent is a log in this session.
    m.logCount.mockImplementation(async ({ where }) => where.id.in.length);
  });

  it("returns the auth error when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await reorder({ orderedIds: ["a"] })).status).toBe(401);
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it.each([[{}], [{ orderedIds: [] }], [{ orderedIds: "a" }]])("rejects %j with 400", async (body) => {
    expect((await reorder(body)).status).toBe(400);
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it("returns 404 for a session the user does not own", async () => {
    m.sessionFindFirst.mockResolvedValue(null);
    expect((await reorder({ orderedIds: ["a"] })).status).toBe(404);
    expect(m.sessionFindFirst.mock.calls[0][0].where).toEqual({ id: "s1", userId: TEST_USER_ID });
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it("moves everything to temporary negative slots first, then to the final order", async () => {
    const res = await reorder({ orderedIds: ["a", "b", "c"] });
    expect(await res.json()).toEqual({ success: true });
    const calls = m.tx.exerciseLog.update.mock.calls.map(([arg]) => [arg.where.id, arg.data.order]);
    expect(calls).toEqual([
      ["a", -1], ["b", -2], ["c", -3],
      ["a", 0], ["b", 1], ["c", 2],
    ]);
  });

  it("checks the ids against this session's exercise logs", async () => {
    await reorder({ orderedIds: ["a", "b"] });
    expect(m.logCount).toHaveBeenCalledWith({ where: { id: { in: ["a", "b"] }, sessionId: "s1" } });
  });

  it("refuses to reorder exercise logs that are not part of this session", async () => {
    m.logCount.mockResolvedValue(1); // only "mine" is in the session
    const res = await reorder({ orderedIds: ["mine", "log-from-another-users-session"] });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "orderedIds must be distinct exercises in this session" });
    expect(m.transaction).not.toHaveBeenCalled();
    expect(m.tx.exerciseLog.update).not.toHaveBeenCalled();
  });

  it.each([[["a", "a"]], [["a", 5]]])("rejects duplicate or non-string ids %j", async (orderedIds) => {
    expect((await reorder({ orderedIds })).status).toBe(400);
    expect(m.logCount).not.toHaveBeenCalled();
    expect(m.transaction).not.toHaveBeenCalled();
  });
});
