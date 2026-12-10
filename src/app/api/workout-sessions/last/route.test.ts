import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { day, fromLocalDate, getRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const m = vi.hoisted(() => ({ requireAuth: vi.fn(), findFirst: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({ prisma: { workoutSession: { findFirst: m.findFirst } } }));

import { GET } from "./route";

const URL = "http://localhost/api/workout-sessions/last";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 23, 30)); // Dec 10 in UTC
  m.requireAuth.mockResolvedValue(signedIn());
});
afterEach(() => vi.useRealTimers());

describe("GET /api/workout-sessions/last", () => {
  it("returns the auth error and skips the query when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await GET(getRequest(URL))).status).toBe(401);
    expect(m.findFirst).not.toHaveBeenCalled();
  });

  it("looks for this user's latest day with a completed set before the browser's today", async () => {
    m.findFirst.mockResolvedValue(null);
    await GET(fromLocalDate(getRequest(URL), "2026-12-08"));
    const query = m.findFirst.mock.calls[0][0];
    expect(query.where).toEqual({
      userId: TEST_USER_ID,
      date: { lt: day("2026-12-08") },
      exerciseLogs: { some: { sets: { some: { completed: true } } } },
    });
    expect(query.orderBy).toEqual({ date: "desc" });
  });

  it("uses `before` when given", async () => {
    m.findFirst.mockResolvedValue(null);
    await GET(getRequest(`${URL}?before=2026-11-30`));
    expect(m.findFirst.mock.calls[0][0].where.date).toEqual({ lt: day("2026-11-30") });
  });

  it("rejects a malformed `before` with 400", async () => {
    const res = await GET(getRequest(`${URL}?before=2026-02-30`));
    expect(res.status).toBe(400);
    expect(m.findFirst).not.toHaveBeenCalled();
  });

  it("returns null when there is no earlier workout", async () => {
    m.findFirst.mockResolvedValue(null);
    expect(await (await GET(getRequest(URL))).json()).toBeNull();
  });

  it("returns the day and its exercises in order", async () => {
    const bench = { id: "e1", name: "Bench Press", muscleGroup: "CHEST" };
    const row = { id: "e2", name: "Cable Row", muscleGroup: "BACK" };
    m.findFirst.mockResolvedValue({
      date: day("2026-12-07"),
      exerciseLogs: [{ exercise: bench }, { exercise: row }],
    });
    expect(await (await GET(getRequest(URL))).json()).toEqual({
      date: "2026-12-07",
      exercises: [bench, row],
    });
  });
});
