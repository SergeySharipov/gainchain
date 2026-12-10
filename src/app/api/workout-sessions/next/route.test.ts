import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { day, fromLocalDate, getRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const m = vi.hoisted(() => ({ requireAuth: vi.fn(), findMany: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({ prisma: { workoutSession: { findMany: m.findMany } } }));

import { GET } from "./route";

const URL = "http://localhost/api/workout-sessions/next";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 23, 30)); // Dec 10 in UTC
  m.requireAuth.mockResolvedValue(signedIn());
});
afterEach(() => vi.useRealTimers());

describe("GET /api/workout-sessions/next", () => {
  it("returns the auth error and skips the query when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await GET(getRequest(URL))).status).toBe(401);
    expect(m.findMany).not.toHaveBeenCalled();
  });

  it("looks at this user's recent days with a completed set before the browser's today", async () => {
    m.findMany.mockResolvedValue([]);
    await GET(fromLocalDate(getRequest(URL), "2026-12-08"));
    const query = m.findMany.mock.calls[0][0];
    expect(query.where).toEqual({
      userId: TEST_USER_ID,
      date: { lt: day("2026-12-08") },
      exerciseLogs: { some: { sets: { some: { completed: true } } } },
    });
    expect(query.orderBy).toEqual({ date: "desc" });
    expect(query.take).toBe(12);
  });

  it("uses `before` when given", async () => {
    m.findMany.mockResolvedValue([]);
    await GET(getRequest(`${URL}?before=2026-11-30`));
    expect(m.findMany.mock.calls[0][0].where.date).toEqual({ lt: day("2026-11-30") });
  });

  it("rejects a malformed `before` with 400", async () => {
    const res = await GET(getRequest(`${URL}?before=2026-02-30`));
    expect(res.status).toBe(400);
    expect(m.findMany).not.toHaveBeenCalled();
  });

  it("returns null when there is no earlier workout", async () => {
    m.findMany.mockResolvedValue([]);
    expect(await (await GET(getRequest(URL))).json()).toBeNull();
  });

  it("returns the day and its exercises in order", async () => {
    const bench = { id: "e1", name: "Bench Press", muscleGroup: "CHEST" };
    const row = { id: "e2", name: "Cable Row", muscleGroup: "BACK" };
    m.findMany.mockResolvedValue([
      {
        date: day("2026-12-07"),
        exerciseLogs: [
          { exercise: bench, sets: [{ weight: 135, reps: 10 }] },
          { exercise: row, sets: [] },
        ],
      },
    ]);
    expect(await (await GET(getRequest(URL))).json()).toEqual({
      date: "2026-12-07",
      exercises: [{ ...bench, sets: [{ weight: 135, reps: 10 }] }, { ...row, sets: [] }],
    });
  });

  it("suggests the workout whose groups are most overdue, not the latest", async () => {
    const legs = { id: "e3", name: "Squat", muscleGroup: "LEGS" };
    const bench = { id: "e1", name: "Bench Press", muscleGroup: "CHEST" };
    const row = { id: "e2", name: "Cable Row", muscleGroup: "BACK" };
    m.findMany.mockResolvedValue([
      { date: day("2026-12-07"), exerciseLogs: [{ exercise: legs, sets: [] }] },
      { date: day("2026-12-05"), exerciseLogs: [{ exercise: row, sets: [] }] },
      { date: day("2026-12-03"), exerciseLogs: [{ exercise: bench, sets: [] }] },
    ]);
    expect((await (await GET(getRequest(URL))).json()).date).toBe("2026-12-03");
  });
});
