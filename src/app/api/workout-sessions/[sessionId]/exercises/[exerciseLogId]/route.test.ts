import { beforeEach, describe, expect, it, vi } from "vitest";
import { getRequest, jsonRequest, params, signedIn, signedOut, TEST_USER_ID } from "../../../../../../../test/route-helpers";

const m = vi.hoisted(() => {
  const tx = { exerciseSet: { deleteMany: vi.fn(), createMany: vi.fn() }, exerciseLog: { update: vi.fn() } };
  return {
    tx,
    requireAuth: vi.fn(),
    sessionFindFirst: vi.fn(),
    logFindFirst: vi.fn(),
    logDelete: vi.fn(),
    exerciseFindUnique: vi.fn(),
    transaction: vi.fn(),
  };
});
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    workoutSession: { findFirst: m.sessionFindFirst },
    exerciseLog: { findFirst: m.logFindFirst, delete: m.logDelete },
    exercise: { findUnique: m.exerciseFindUnique },
    $transaction: m.transaction,
  },
}));

import { DELETE, PATCH } from "./route";

const ctx = params({ sessionId: "s1", exerciseLogId: "log1" });
const patch = (body: unknown) => PATCH(jsonRequest(body, "PATCH"), ctx);
const del = () => DELETE(getRequest(), ctx);

beforeEach(() => {
  m.requireAuth.mockResolvedValue(signedIn());
  m.sessionFindFirst.mockResolvedValue({ id: "s1" });
  m.logFindFirst.mockResolvedValue({ id: "log1" });
  m.exerciseFindUnique.mockResolvedValue({ id: "e2" });
  m.transaction.mockImplementation(async (fn) => fn(m.tx));
  m.tx.exerciseLog.update.mockImplementation(async ({ data }) => ({ id: "log1", ...data }));
});

describe.each([
  ["PATCH", () => patch({ newExerciseId: "e2" })],
  ["DELETE", () => del()],
])("%s ownership chain", (_name, call) => {
  it("returns the auth error and touches nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await call()).status).toBe(401);
    expect(m.sessionFindFirst).not.toHaveBeenCalled();
  });

  it("returns 404 when the session is not the user's", async () => {
    m.sessionFindFirst.mockResolvedValue(null);
    const res = await call();
    expect(res.status).toBe(404);
    expect(m.sessionFindFirst.mock.calls[0][0].where).toEqual({ id: "s1", userId: TEST_USER_ID });
    expect(m.logDelete).not.toHaveBeenCalled();
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it("returns 404 when the exercise log is not in that session", async () => {
    m.logFindFirst.mockResolvedValue(null);
    const res = await call();
    expect(res.status).toBe(404);
    expect(m.logFindFirst.mock.calls[0][0].where).toEqual({ id: "log1", sessionId: "s1" });
    expect(m.logDelete).not.toHaveBeenCalled();
    expect(m.transaction).not.toHaveBeenCalled();
  });
});

describe("PATCH validation", () => {
  it("requires newExerciseId", async () => {
    expect((await patch({})).status).toBe(400);
    expect((await PATCH(jsonRequest("not json", "PATCH"), ctx)).status).toBe(400);
    expect(m.sessionFindFirst).not.toHaveBeenCalled();
  });

  it("rejects a non-boolean keepSets rather than guessing", async () => {
    expect((await patch({ newExerciseId: "e2", keepSets: "yes" })).status).toBe(400);
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it("rejects an exercise that doesn't exist, before dropping any sets", async () => {
    m.exerciseFindUnique.mockResolvedValue(null);
    const res = await patch({ newExerciseId: "ghost" });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Unknown exercise" });
    expect(m.transaction).not.toHaveBeenCalled();
  });
});

describe("PATCH swap exercise", () => {
  it("deletes the old sets and points the log at the new exercise, atomically", async () => {
    const res = await patch({ newExerciseId: "e2" });
    expect(await res.json()).toMatchObject({ id: "log1", exerciseId: "e2" });
    expect(m.tx.exerciseSet.deleteMany).toHaveBeenCalledWith({ where: { exerciseLogId: "log1" } });
    expect(m.tx.exerciseLog.update.mock.calls[0][0]).toMatchObject({ where: { id: "log1" }, data: { exerciseId: "e2" } });
  });

  it("preloads the new exercise's last sets as a plan", async () => {
    m.logFindFirst.mockResolvedValueOnce({ id: "log1", sessionId: "s1" }).mockResolvedValueOnce({
      sets: [{ weight: 60, reps: 8 }, { weight: 65, reps: 6 }],
    });
    await patch({ newExerciseId: "e2" });
    expect(m.tx.exerciseSet.createMany.mock.calls[0][0].data).toMatchObject([
      { exerciseLogId: "log1", setNumber: 1, weight: 60, reps: 8, completed: false },
      { exerciseLogId: "log1", setNumber: 2, weight: 65, reps: 6, completed: false },
    ]);
  });

  it("keeps the sets when keepSets is true", async () => {
    const res = await patch({ newExerciseId: "e2", keepSets: true });
    expect(await res.json()).toMatchObject({ id: "log1", exerciseId: "e2" });
    expect(m.tx.exerciseSet.deleteMany).not.toHaveBeenCalled();
    expect(m.tx.exerciseLog.update.mock.calls[0][0]).toMatchObject({ where: { id: "log1" }, data: { exerciseId: "e2" } });
  });
});

describe("DELETE", () => {
  it("deletes the log", async () => {
    expect(await (await del()).json()).toEqual({ success: true });
    expect(m.logDelete).toHaveBeenCalledWith({ where: { id: "log1" } });
  });
});
