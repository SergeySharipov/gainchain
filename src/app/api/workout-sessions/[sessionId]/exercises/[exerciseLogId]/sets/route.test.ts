import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { jsonRequest, params, signedIn, signedOut, TEST_USER_ID } from "../../../../../../../../test/route-helpers";

const m = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  logFindFirst: vi.fn(),
  setFindFirst: vi.fn(),
  setCreate: vi.fn(),
  setUpdate: vi.fn(),
  setDelete: vi.fn(),
}));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    exerciseLog: { findFirst: m.logFindFirst },
    exerciseSet: { findFirst: m.setFindFirst, create: m.setCreate, update: m.setUpdate, delete: m.setDelete },
  },
}));

import { DELETE, PATCH, POST } from "./route";

const ctx = params({ sessionId: "s1", exerciseLogId: "log1" });
const post = (body: unknown) => POST(jsonRequest(body), ctx);
const patch = (body: unknown) => PATCH(jsonRequest(body, "PATCH"), ctx);
const del = (body: unknown) => DELETE(jsonRequest(body, "DELETE"), ctx);

beforeEach(() => {
  m.requireAuth.mockResolvedValue(signedIn());
  m.logFindFirst.mockResolvedValue({ id: "log1" });
  m.setFindFirst.mockResolvedValue(null);
  m.setCreate.mockImplementation(async ({ data }) => ({ id: "set-new", ...data }));
  m.setUpdate.mockImplementation(async ({ data }) => ({ id: "set1", ...data }));
});

describe.each([
  ["POST", () => post({ weight: 100, reps: 5 })],
  ["PATCH", () => patch({ setId: "set1", weight: 100, reps: 5 })],
  ["DELETE", () => del({ setId: "set1" })],
])("%s ownership chain", (_name, call) => {
  it("returns the auth error and touches nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await call()).status).toBe(401);
    expect(m.logFindFirst).not.toHaveBeenCalled();
  });

  it("requires the log to be in this session and the session to be the user's", async () => {
    await call();
    expect(m.logFindFirst.mock.calls[0][0].where).toEqual({
      id: "log1",
      sessionId: "s1",
      session: { userId: TEST_USER_ID },
    });
  });

  it("returns 404 and writes nothing when the chain does not match", async () => {
    m.logFindFirst.mockResolvedValue(null);
    expect((await call()).status).toBe(404);
    expect(m.setCreate).not.toHaveBeenCalled();
    expect(m.setUpdate).not.toHaveBeenCalled();
    expect(m.setDelete).not.toHaveBeenCalled();
  });
});

describe("POST", () => {
  it("creates a planned set when there is no difficulty", async () => {
    const res = await post({ weight: 100, reps: 5 });
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ exerciseLogId: "log1", weight: 100, reps: 5, difficulty: null, completed: false });
  });

  it("creates a completed set when a difficulty is given", async () => {
    await post({ weight: 100, reps: 5, difficulty: "HARD" });
    expect(m.setCreate.mock.calls[0][0].data).toMatchObject({ difficulty: "HARD", completed: true });
  });

  it("numbers the first set 1 and later sets after the highest", async () => {
    await post({ weight: 1, reps: 1 }); // no sets yet
    expect(m.setCreate.mock.calls[0][0].data.setNumber).toBe(1);

    m.setFindFirst.mockResolvedValue({ setNumber: 3 });
    await post({ weight: 1, reps: 1 });
    expect(m.setCreate.mock.calls[1][0].data.setNumber).toBe(4);
  });

  it("retries with the next free number when a concurrent add took the same one", async () => {
    m.setFindFirst.mockResolvedValueOnce({ setNumber: 3 }).mockResolvedValueOnce({ setNumber: 4 });
    m.setCreate.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", { code: "P2002", clientVersion: "test" }),
    );
    const res = await post({ weight: 1, reps: 1 });
    expect(res.status).toBe(201);
    expect(m.setCreate.mock.calls.map(([arg]) => arg.data.setNumber)).toEqual([4, 5]);
  });

  describe("restoring a deleted set", () => {
    it("reuses the requested slot when it is free", async () => {
      m.setFindFirst.mockImplementation(async ({ where }) => (where.setNumber === undefined ? { setNumber: 5 } : null));
      await post({ weight: 1, reps: 1, setNumber: 2 });
      expect(m.setCreate.mock.calls[0][0].data.setNumber).toBe(2);
    });

    it("appends instead when the slot is taken", async () => {
      m.setFindFirst.mockImplementation(async ({ where }) =>
        where.setNumber === undefined ? { setNumber: 5 } : { id: "taken" },
      );
      await post({ weight: 1, reps: 1, setNumber: 2 });
      expect(m.setCreate.mock.calls[0][0].data.setNumber).toBe(6);
    });

    it.each([[0], [-1], [1.5], ["2"]])("ignores an invalid setNumber %j", async (setNumber) => {
      await post({ weight: 1, reps: 1, setNumber });
      expect(m.setCreate.mock.calls[0][0].data.setNumber).toBe(1);
    });

    it("keeps a valid original timestamp and ignores a bad one", async () => {
      await post({ weight: 1, reps: 1, timestamp: "2026-12-01T10:00:00.000Z" });
      expect(m.setCreate.mock.calls[0][0].data.timestamp).toEqual(new Date("2026-12-01T10:00:00.000Z"));

      const before = Date.now();
      await post({ weight: 1, reps: 1, timestamp: "garbage" });
      expect(m.setCreate.mock.calls[1][0].data.timestamp.getTime()).toBeGreaterThanOrEqual(before);
    });
  });
});

describe("PATCH", () => {
  it("returns 404 when the set is not in this exercise log", async () => {
    const res = await patch({ setId: "set-elsewhere", weight: 1, reps: 1 });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Set not found" });
    expect(m.setFindFirst.mock.calls[0][0].where).toEqual({ id: "set-elsewhere", exerciseLogId: "log1" });
    expect(m.setUpdate).not.toHaveBeenCalled();
  });

  it("marks a set completed when a difficulty is given", async () => {
    m.setFindFirst.mockResolvedValue({ id: "set1" });
    await patch({ setId: "set1", weight: 100, reps: 5, difficulty: "NORMAL" });
    expect(m.setUpdate.mock.calls[0][0]).toMatchObject({
      where: { id: "set1" },
      data: { weight: 100, reps: 5, difficulty: "NORMAL", completed: true },
    });
  });

  it("reverts a set to planned when the difficulty is cleared", async () => {
    m.setFindFirst.mockResolvedValue({ id: "set1" });
    await patch({ setId: "set1", weight: 100, reps: 5, difficulty: null });
    expect(m.setUpdate.mock.calls[0][0].data).toMatchObject({ difficulty: null, completed: false });
  });

  it("stamps the time when a planned set becomes completed", async () => {
    m.setFindFirst.mockResolvedValue({ id: "set1", completed: false });
    const before = Date.now();
    await patch({ setId: "set1", weight: 100, reps: 5, difficulty: "NORMAL" });
    expect(m.setUpdate.mock.calls[0][0].data.timestamp.getTime()).toBeGreaterThanOrEqual(before);
  });

  it("keeps the original time when editing a completed set", async () => {
    m.setFindFirst.mockResolvedValue({ id: "set1", completed: true });
    await patch({ setId: "set1", weight: 105, reps: 5, difficulty: "HARD" });
    expect(m.setUpdate.mock.calls[0][0].data).not.toHaveProperty("timestamp");
  });
});

describe("DELETE", () => {
  it("returns 404 when the set is not in this exercise log", async () => {
    expect((await del({ setId: "set-elsewhere" })).status).toBe(404);
    expect(m.setFindFirst.mock.calls[0][0].where).toEqual({ id: "set-elsewhere", exerciseLogId: "log1" });
    expect(m.setDelete).not.toHaveBeenCalled();
  });

  it("deletes the set", async () => {
    m.setFindFirst.mockResolvedValue({ id: "set1" });
    expect(await (await del({ setId: "set1" })).json()).toEqual({ success: true });
    expect(m.setDelete).toHaveBeenCalledWith({ where: { id: "set1" } });
  });
});

describe("input validation", () => {
  it.each([
    ["text for reps", { weight: 100, reps: "five" }],
    ["fractional reps", { weight: 100, reps: 5.5 }],
    ["a negative weight", { weight: -10, reps: 5 }],
    ["an absurd weight", { weight: 1e9, reps: 5 }],
    ["an unknown difficulty", { weight: 100, reps: 5, difficulty: "EASY" }],
    ["no weight", { reps: 5 }],
  ])("POST rejects %s with 400 and saves nothing", async (_label, body) => {
    expect((await post(body)).status).toBe(400);
    expect(m.logFindFirst).not.toHaveBeenCalled();
    expect(m.setCreate).not.toHaveBeenCalled();
  });

  it("POST still accepts a bodyweight set of zero weight", async () => {
    expect((await post({ weight: 0, reps: 12 })).status).toBe(201);
  });

  it.each([
    ["no setId", { weight: 100, reps: 5 }],
    ["fractional reps", { setId: "set1", reps: 5.5 }],
  ])("PATCH rejects %s with 400 and changes nothing", async (_label, body) => {
    expect((await patch(body)).status).toBe(400);
    expect(m.setUpdate).not.toHaveBeenCalled();
  });

  it("DELETE without a setId is a 400, not a lookup that matches any set", async () => {
    expect((await del({})).status).toBe(400);
    expect(m.setFindFirst).not.toHaveBeenCalled();
    expect(m.setDelete).not.toHaveBeenCalled();
  });
});
