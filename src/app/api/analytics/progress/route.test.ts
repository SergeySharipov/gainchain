import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { day, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const { requireAuth, findSessions, findSets } = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  findSessions: vi.fn(),
  findSets: vi.fn(),
}));
vi.mock("@/lib/auth-utils", () => ({ requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: { workoutSession: { findMany: findSessions }, exerciseSet: { findMany: findSets } },
}));

import { GET } from "./route";

// Today is Wed 2026-12-09. For period=1m (4 weeks = 28 days):
//   current period  2026-11-12 .. 2026-12-09  (weeks start 11-12, 11-19, 11-26, 12-03)
//   previous period 2026-10-15 .. 2026-11-11
type SetRow = { weight: number | null; reps: number | null };
const s = (weight: number | null, reps: number | null): SetRow => ({ weight, reps });
const log = (id: string, sets: SetRow[], isTimeBased = false) => ({
  exercise: { id, name: `Exercise ${id}`, isTimeBased },
  sets,
});
const session = (date: string, logs: ReturnType<typeof log>[] = [], attended = false) => ({
  date: day(date),
  attended,
  exerciseLogs: logs,
});
const prRow = (id: string, weight: number, date: string) => ({
  weight,
  exerciseLog: { exercise: { id, name: `Exercise ${id}` }, session: { date: day(date) } },
});

const get = (period?: string) =>
  GET(new NextRequest(`http://localhost/api/analytics/progress${period ? `?period=${period}` : ""}`));
const body = async (period = "1m") => (await get(period)).json();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 12));
  requireAuth.mockResolvedValue(signedIn());
  findSessions.mockResolvedValue([]);
  findSets.mockResolvedValue([]);
});
afterEach(() => vi.useRealTimers());

describe("GET /api/analytics/progress request handling", () => {
  it("returns the auth error and skips the queries when signed out", async () => {
    requireAuth.mockResolvedValue(signedOut());
    expect((await get("1m")).status).toBe(401);
    expect(findSessions).not.toHaveBeenCalled();
    expect(findSets).not.toHaveBeenCalled();
  });

  it("rejects an unknown period", async () => {
    const res = await get("2w");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid period" });
    expect(findSessions).not.toHaveBeenCalled();
  });

  it.each([
    ["1m", 4],
    ["3m", 13],
    ["6m", 26],
    ["1y", 52],
  ])("period %s spans %i whole weeks", async (period, weeks) => {
    const data = await body(period);
    expect(data.period).toBe(period);
    expect(data.weeks).toBe(weeks);
    expect(data.weeklyGymDays).toEqual(Array(weeks).fill(0));
  });

  it("defaults to 3 months", async () => {
    expect((await (await get()).json()).period).toBe("3m");
  });

  it("reports the date range ending today", async () => {
    const data = await body("1m");
    expect(data.start).toBe("2026-11-12");
    expect(data.end).toBe("2026-12-09");
  });

  it("ends today by the local calendar day, even late in the evening", async () => {
    vi.setSystemTime(new Date(2026, 11, 9, 23, 45)); // Dec 10 in UTC
    expect((await body("1m")).end).toBe("2026-12-09");
  });

  it("scopes both queries to the user and the right windows", async () => {
    await get("1m");
    const sessionWhere = findSessions.mock.calls[0][0].where;
    expect(sessionWhere.userId).toBe(TEST_USER_ID);
    expect(sessionWhere.date.gte).toEqual(day("2026-10-15")); // start of previous period
    expect(sessionWhere.date.lte.toISOString()).toBe("2026-12-09T23:59:59.999Z");

    // PR detection needs all history up to today.
    const setWhere = findSets.mock.calls[0][0].where;
    expect(setWhere.exerciseLog.session.userId).toBe(TEST_USER_ID);
    expect(setWhere.exerciseLog.session.date).toEqual({ lte: expect.any(Date) });
    expect(setWhere.exerciseLog.session.date.gte).toBeUndefined();
  });
});

describe("GET /api/analytics/progress totals", () => {
  it("returns zeros with no data", async () => {
    const zero = { gymDays: 0, sets: 0, volume: 0, prs: 0 };
    const data = await body();
    expect(data.current).toEqual(zero);
    expect(data.previous).toEqual(zero);
  });

  it("totals sets, volume and gym days, bucketed by week", async () => {
    findSessions.mockResolvedValue([
      session("2026-10-20", [log("bench", [s(80, 5)])]), // previous period
      session("2026-11-13", [log("bench", [s(100, 5), s(100, 5)])]), // week 0
      session("2026-11-13", [log("row", [s(50, 10)])]), // same day: one gym day
      session("2026-11-20", [], true), // week 1, attended only
      session("2026-12-08", [log("plank", [s(null, 60)], true)]), // week 3, time-based
      session("2026-12-09", [log("bench", [])]), // not attended, no sets: not a gym day
    ]);
    const data = await body();

    expect(data.current).toEqual({ gymDays: 3, sets: 4, volume: 1500, prs: 0 });
    expect(data.previous).toEqual({ gymDays: 1, sets: 1, volume: 400, prs: 0 });
    expect(data.weeklyGymDays).toEqual([1, 1, 0, 1]);
  });

  it("counts time-based sets but leaves them out of volume", async () => {
    findSessions.mockResolvedValue([
      session("2026-12-01", [log("bench", [s(50, 10)]), log("plank", [s(20, 60)], true)]),
    ]);
    expect((await body()).current).toMatchObject({ sets: 2, volume: 500 });
  });

  it("rounds volume for decimal weights", async () => {
    findSessions.mockResolvedValue([session("2026-12-01", [log("curl", [s(2.5, 3), s(2.5, 4)])])]);
    expect((await body()).current.volume).toBe(18); // 7.5 + 10 = 17.5
  });

  it("splits on the first day of the current period", async () => {
    findSessions.mockResolvedValue([
      session("2026-11-11", [log("bench", [s(100, 1)])]), // last day of previous
      session("2026-11-12", [log("bench", [s(100, 1)])]), // first day of current
    ]);
    const data = await body();
    expect(data.previous.gymDays).toBe(1);
    expect(data.current.gymDays).toBe(1);
    expect(data.weeklyGymDays).toEqual([1, 0, 0, 0]);
  });
});

describe("GET /api/analytics/progress PRs", () => {
  it("counts PRs per period using all-time history for the baseline", async () => {
    findSets.mockResolvedValue([
      prRow("deadlift", 100, "2026-09-01"), // baseline, before both periods
      prRow("deadlift", 110, "2026-09-10"), // PR, but older than the previous period
      prRow("squat", 100, "2026-10-01"), // baseline
      prRow("squat", 110, "2026-10-20"), // PR in previous period
      prRow("squat", 105, "2026-11-14"), // below the best: no PR
      prRow("bench", 80, "2026-10-20"), // baseline in previous period
      prRow("bench", 100, "2026-11-13"), // PR in current period
    ]);
    const data = await body();
    expect(data.current.prs).toBe(1);
    expect(data.previous.prs).toBe(1);
  });

  it("does not count a first-ever session as a PR", async () => {
    findSets.mockResolvedValue([prRow("squat", 100, "2026-11-20")]);
    expect((await body()).current.prs).toBe(0);
  });
});
