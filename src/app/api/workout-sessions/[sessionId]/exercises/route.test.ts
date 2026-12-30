import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { day, jsonRequest, params, signedIn, signedOut, TEST_USER_ID } from "../../../../../../test/route-helpers";

const m = vi.hoisted(() => {
  const tx = {
    exerciseLog: { createManyAndReturn: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn() },
    exerciseSet: { createMany: vi.fn() },
  };
  return {
    tx,
    requireAuth: vi.fn(),
    sessionFindFirst: vi.fn(),
    logFindFirst: vi.fn(),
    logCount: vi.fn(),
    exerciseCount: vi.fn(),
    transaction: vi.fn(),
  };
});
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    workoutSession: { findFirst: m.sessionFindFirst },
    exerciseLog: { findFirst: m.logFindFirst, count: m.logCount },
    exercise: { count: m.exerciseCount },
    $transaction: m.transaction,
  },
}));

import { PATCH, POST } from "./route";

const ctx = params({ sessionId: "s1" });
const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError("Unique constraint failed", { code: "P2002", clientVersion: "test" });
const post = (body: unknown) => POST(jsonRequest(body), ctx);
const reorder = (body: unknown) => PATCH(jsonRequest(body, "PATCH"), ctx);

beforeEach(() => {
  m.requireAuth.mockResolvedValue(signedIn());
  m.sessionFindFirst.mockResolvedValue({ id: "s1", userId: TEST_USER_ID, date: day("2026-12-09") });
  // By default every exercise asked about exists.
  m.exerciseCount.mockImplementation(async ({ where }) => where.id.in.length);
  m.transaction.mockImplementation(async (fn) => fn(m.tx));
  m.tx.exerciseLog.findFirst.mockResolvedValue(null);
  m.tx.exerciseLog.createManyAndReturn.mockResolvedValue([{ id: "log-new", exerciseId: "e1" }]);
  m.tx.exerciseLog.findMany.mockResolvedValue([{ id: "log-new", sets: [] }]);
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

  it.each([
    ["no exercise", {}],
    ["a non-string exercise", { exerciseId: 5 }],
    ["an empty list", { exerciseIds: [] }],
    ["a list with a non-string", { exerciseIds: ["e1", 5] }],
    ["an oversized list", { exerciseIds: Array(51).fill("e1") }],
    ["a non-boolean addTemplateSets", { exerciseId: "e1", addTemplateSets: "yes" }],
  ])("rejects %s with 400, before touching the session", async (_label, body) => {
    expect((await post(body)).status).toBe(400);
    expect(m.sessionFindFirst).not.toHaveBeenCalled();
  });

  it("rejects an exercise that doesn't exist with 400 instead of a foreign-key 500", async () => {
    m.exerciseCount.mockResolvedValue(0);
    const res = await post({ exerciseId: "ghost" });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Unknown exercise" });
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it("puts the first exercise at order 0", async () => {
    const res = await post({ exerciseId: "e1" }); // no logs in the session yet
    expect(res.status).toBe(201);
    expect(m.tx.exerciseLog.createManyAndReturn.mock.calls[0][0].data).toEqual([{ sessionId: "s1", exerciseId: "e1", order: 0 }]);
    expect(await res.json()).toEqual({ id: "log-new", sets: [] });
  });

  it("appends after the highest existing order, read inside the transaction", async () => {
    m.tx.exerciseLog.findFirst.mockResolvedValue({ order: 4 });
    await post({ exerciseId: "e1" });
    expect(m.tx.exerciseLog.findFirst.mock.calls[0][0]).toMatchObject({ where: { sessionId: "s1" }, orderBy: { order: "desc" } });
    expect(m.tx.exerciseLog.createManyAndReturn.mock.calls[0][0].data[0].order).toBe(5);
  });

  it("retries with the next free order when a concurrent add took the same one", async () => {
    m.tx.exerciseLog.findFirst.mockResolvedValueOnce({ order: 4 }).mockResolvedValueOnce({ order: 5 });
    m.tx.exerciseLog.createManyAndReturn
      .mockRejectedValueOnce(uniqueViolation())
      .mockResolvedValueOnce([{ id: "log-new", exerciseId: "e1" }]);
    const res = await post({ exerciseId: "e1" });
    expect(res.status).toBe(201);
    expect(m.tx.exerciseLog.createManyAndReturn.mock.calls.map(([arg]) => arg.data[0].order)).toEqual([5, 6]);
  });

  it("gives up after a few collisions instead of looping", async () => {
    m.tx.exerciseLog.createManyAndReturn.mockRejectedValue(uniqueViolation());
    await expect(post({ exerciseId: "e1" })).rejects.toThrow();
    expect(m.tx.exerciseLog.createManyAndReturn).toHaveBeenCalledTimes(3);
  });

  it("does not retry other errors", async () => {
    m.tx.exerciseLog.createManyAndReturn.mockRejectedValue(new Error("connection lost"));
    await expect(post({ exerciseId: "e1" })).rejects.toThrow("connection lost");
    expect(m.tx.exerciseLog.createManyAndReturn).toHaveBeenCalledTimes(1);
  });

  it("looks up previous sets only from the user's earlier sessions", async () => {
    await post({ exerciseId: "e1", addTemplateSets: true });
    const where = m.logFindFirst.mock.calls[0][0].where;
    expect(where.exerciseId).toBe("e1");
    expect(where.session).toEqual({ userId: TEST_USER_ID, date: { lt: day("2026-12-09") } });
  });

  it("copies the last session's weights and reps as planned sets when asked", async () => {
    m.logFindFirst.mockResolvedValue({ sets: [{ weight: 100, reps: 8 }, { weight: 110, reps: 6 }] });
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

describe("POST /api/workout-sessions/[sessionId]/exercises with a list", () => {
  const history: Record<string, object[]> = { e1: [{ weight: 100, reps: 8 }], e2: [{ weight: 50, reps: 12 }] };
  beforeEach(() => {
    m.logFindFirst.mockImplementation(async ({ where }) => ({ sets: history[where.exerciseId] }));
    m.tx.exerciseLog.createManyAndReturn.mockImplementation(async ({ data }) =>
      data.map((d: { exerciseId: string; order: number }) => ({ id: `log-${d.order}`, exerciseId: d.exerciseId })),
    );
  });

  it("adds them all in one transaction, in the order given, and returns the list", async () => {
    m.tx.exerciseLog.findFirst.mockResolvedValue({ order: 2 });
    m.tx.exerciseLog.findMany.mockResolvedValue([{ id: "log-3" }, { id: "log-4" }]);
    const res = await post({ exerciseIds: ["e2", "e1"] });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual([{ id: "log-3" }, { id: "log-4" }]);
    expect(m.transaction).toHaveBeenCalledTimes(1);
    expect(m.tx.exerciseLog.createManyAndReturn.mock.calls[0][0].data).toEqual([
      { sessionId: "s1", exerciseId: "e2", order: 3 },
      { sessionId: "s1", exerciseId: "e1", order: 4 },
    ]);
  });

  it("gives each exercise its own previous sets, including one picked twice", async () => {
    await post({ exerciseIds: ["e1", "e2", "e1"], addTemplateSets: true });
    expect(m.logFindFirst).toHaveBeenCalledTimes(2);
    expect(m.tx.exerciseSet.createMany.mock.calls[0][0].data).toMatchObject([
      { exerciseLogId: "log-0", setNumber: 1, weight: 100, reps: 8 },
      { exerciseLogId: "log-1", setNumber: 1, weight: 50, reps: 12 },
      { exerciseLogId: "log-2", setNumber: 1, weight: 100, reps: 8 },
    ]);
  });

  it("adds nothing when any exercise doesn't exist", async () => {
    m.exerciseCount.mockResolvedValue(1);
    expect((await post({ exerciseIds: ["e1", "ghost"] })).status).toBe(400);
    expect(m.transaction).not.toHaveBeenCalled();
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

  it("retries when an overlapping write collides on an order value", async () => {
    m.tx.exerciseLog.update.mockRejectedValueOnce(uniqueViolation());
    const res = await reorder({ orderedIds: ["a", "b"] });
    expect(await res.json()).toEqual({ success: true });
    expect(m.transaction).toHaveBeenCalledTimes(2);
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
