import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { jsonRequest, params, signedIn, signedOut, TEST_USER_ID } from "../../../../../../test/route-helpers";

const m = vi.hoisted(() => {
  const tx = {
    exerciseLog: { findFirst: vi.fn(), create: vi.fn() },
    workoutSession: { findUniqueOrThrow: vi.fn() },
  };
  return {
    tx,
    requireAuth: vi.fn(),
    sessionFindFirst: vi.fn(),
    exerciseCount: vi.fn(),
    transaction: vi.fn(),
  };
});
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    workoutSession: { findFirst: m.sessionFindFirst },
    exercise: { count: m.exerciseCount },
    $transaction: m.transaction,
  },
}));

import { POST } from "./route";

const post = (body: unknown) => POST(jsonRequest(body), params({ sessionId: "s1" }));
const plan = {
  exercises: [
    { exerciseId: "e1", sets: [{ weight: 135, reps: 8 }, { weight: 145, reps: 6 }] },
    { exerciseId: "e2", sets: [] },
  ],
};

beforeEach(() => {
  m.requireAuth.mockResolvedValue(signedIn());
  m.sessionFindFirst.mockResolvedValue({ id: "s1" });
  m.exerciseCount.mockImplementation(async ({ where }) => where.id.in.length);
  m.transaction.mockImplementation(async (fn) => fn(m.tx));
  m.tx.exerciseLog.findFirst.mockResolvedValue(null);
  m.tx.exerciseLog.create.mockResolvedValue({});
  m.tx.workoutSession.findUniqueOrThrow.mockResolvedValue({ id: "s1", exerciseLogs: [] });
});

describe("POST /api/workout-sessions/[sessionId]/plan", () => {
  it("returns the auth error and writes nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await post(plan)).status).toBe(401);
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it.each([
    [null],
    [{}],
    [{ exercises: [] }],
    [{ exercises: [{ exerciseId: "e1" }] }],
    [{ exercises: [{ exerciseId: "e1", sets: [{ weight: 100, reps: 0 }] }] }],
    [{ exercises: [{ exerciseId: "e1", sets: [{ weight: -1, reps: 5 }] }] }],
    [{ exercises: [{ exerciseId: "e1", sets: [{ weight: 100, reps: 5.5 }] }] }],
    [{ exercises: Array.from({ length: 9 }, () => ({ exerciseId: "e1", sets: [] })) }],
  ])("rejects %j with 400", async (body) => {
    expect((await post(body)).status).toBe(400);
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it("returns 404 for a session the user does not own", async () => {
    m.sessionFindFirst.mockResolvedValue(null);
    expect((await post(plan)).status).toBe(404);
    expect(m.sessionFindFirst.mock.calls[0][0].where).toEqual({ id: "s1", userId: TEST_USER_ID });
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it("rejects a plan with an exercise that doesn't exist", async () => {
    m.exerciseCount.mockResolvedValue(1);
    expect((await post(plan)).status).toBe(400);
    expect(m.exerciseCount).toHaveBeenCalledWith({ where: { id: { in: ["e1", "e2"] } } });
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it("adds every exercise with its planned sets after the existing ones, in one transaction", async () => {
    m.tx.exerciseLog.findFirst.mockResolvedValue({ order: 2 });
    const res = await post(plan);

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: "s1", exerciseLogs: [] });
    expect(m.transaction).toHaveBeenCalledTimes(1);
    const created = m.tx.exerciseLog.create.mock.calls.map(([arg]) => arg.data);
    expect(created).toEqual([
      {
        sessionId: "s1",
        exerciseId: "e1",
        order: 3,
        sets: {
          create: [
            { setNumber: 1, weight: 135, reps: 8, completed: false },
            { setNumber: 2, weight: 145, reps: 6, completed: false },
          ],
        },
      },
      { sessionId: "s1", exerciseId: "e2", order: 4, sets: { create: [] } },
    ]);
  });

  it("retries the whole plan when an overlapping add took the same order", async () => {
    m.tx.exerciseLog.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", { code: "P2002", clientVersion: "test" }),
    );
    expect((await post(plan)).status).toBe(201);
    expect(m.transaction).toHaveBeenCalledTimes(2);
  });

  it("lets other failures through, so nothing is reported as added", async () => {
    m.tx.exerciseLog.create.mockRejectedValue(new Error("connection lost"));
    await expect(post(plan)).rejects.toThrow("connection lost");
    expect(m.transaction).toHaveBeenCalledTimes(1);
  });
});
