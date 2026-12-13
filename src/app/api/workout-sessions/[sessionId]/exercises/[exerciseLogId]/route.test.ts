import { beforeEach, describe, expect, it, vi } from "vitest";
import { getRequest, jsonRequest, params, signedIn, signedOut, TEST_USER_ID } from "../../../../../../../test/route-helpers";

const m = vi.hoisted(() => {
  const tx = { exerciseSet: { deleteMany: vi.fn(), createMany: vi.fn() }, exerciseLog: { update: vi.fn() } };
  return {
    tx,
    requireAuth: vi.fn(),
    sessionFindFirst: vi.fn(),
    logFindFirst: vi.fn(),
    logUpdate: vi.fn(),
    logDelete: vi.fn(),
    exerciseFindUnique: vi.fn(),
    transaction: vi.fn(),
  };
});
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    workoutSession: { findFirst: m.sessionFindFirst },
    exerciseLog: { findFirst: m.logFindFirst, update: m.logUpdate, delete: m.logDelete },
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
  m.logUpdate.mockImplementation(async ({ data }) => ({ id: "log1", ...data }));
  m.exerciseFindUnique.mockResolvedValue({ id: "e2" });
  m.transaction.mockImplementation(async (fn) => fn(m.tx));
  m.tx.exerciseLog.update.mockImplementation(async ({ data }) => ({ id: "log1", ...data }));
});

describe.each([
  ["PATCH", () => patch({ notes: "x" })],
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
    expect(m.logUpdate).not.toHaveBeenCalled();
    expect(m.logDelete).not.toHaveBeenCalled();
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it("returns 404 when the exercise log is not in that session", async () => {
    m.logFindFirst.mockResolvedValue(null);
    const res = await call();
    expect(res.status).toBe(404);
    expect(m.logFindFirst.mock.calls[0][0].where).toEqual({ id: "log1", sessionId: "s1" });
    expect(m.logUpdate).not.toHaveBeenCalled();
    expect(m.logDelete).not.toHaveBeenCalled();
    expect(m.transaction).not.toHaveBeenCalled();
  });
});

describe("PATCH validation", () => {
  it("requires newExerciseId or notes", async () => {
    expect((await patch({})).status).toBe(400);
    expect((await PATCH(jsonRequest("not json", "PATCH"), ctx)).status).toBe(400);
    expect(m.sessionFindFirst).not.toHaveBeenCalled();
  });

  it("rejects non-string notes", async () => {
    const res = await patch({ notes: 5 });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/^notes:/);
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

describe("PATCH notes-only update", () => {
  it("saves trimmed notes and leaves the sets alone", async () => {
    await patch({ notes: "  felt strong  " });
    expect(m.logUpdate.mock.calls[0][0].data).toEqual({ notes: "felt strong" });
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it("caps notes at 1000 characters", async () => {
    await patch({ notes: "x".repeat(1500) });
    expect(m.logUpdate.mock.calls[0][0].data.notes).toHaveLength(1000);
  });

  it.each([[null], [""], ["   "]])("clears notes for %j", async (notes) => {
    await patch({ notes });
    expect(m.logUpdate.mock.calls[0][0].data).toEqual({ notes: null });
  });
});

describe("PATCH swap exercise", () => {
  it("deletes the old sets and points the log at the new exercise, atomically", async () => {
    const res = await patch({ newExerciseId: "e2" });
    expect(await res.json()).toMatchObject({ id: "log1", exerciseId: "e2" });
    expect(m.tx.exerciseSet.deleteMany).toHaveBeenCalledWith({ where: { exerciseLogId: "log1" } });
    expect(m.tx.exerciseLog.update.mock.calls[0][0]).toMatchObject({ where: { id: "log1" }, data: { exerciseId: "e2" } });
    expect(m.logUpdate).not.toHaveBeenCalled();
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

  it("swaps rather than only saving notes when both are sent", async () => {
    await patch({ newExerciseId: "e2", notes: "x" });
    expect(m.transaction).toHaveBeenCalledTimes(1);
    expect(m.logUpdate).not.toHaveBeenCalled();
  });
});

describe("DELETE", () => {
  it("deletes the log", async () => {
    expect(await (await del()).json()).toEqual({ success: true });
    expect(m.logDelete).toHaveBeenCalledWith({ where: { id: "log1" } });
  });
});
