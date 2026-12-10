import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { day, fromLocalDate, getRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const { requireAuth, findMany } = vi.hoisted(() => ({ requireAuth: vi.fn(), findMany: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth }));
vi.mock("@/lib/prisma", () => ({ prisma: { workoutSession: { findMany } } }));

import { GET } from "./route";

// Wednesday 2026-12-09; the current week runs Sun 12-06 .. Sat 12-12.
const sessions = (...dates: string[]) => findMany.mockResolvedValue(dates.map((d) => ({ date: day(d) })));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 12));
  requireAuth.mockResolvedValue(signedIn());
});
afterEach(() => vi.useRealTimers());

describe("GET /api/gym-days/streak", () => {
  it("returns the auth error and skips the query when signed out", async () => {
    requireAuth.mockResolvedValue(signedOut());
    const res = await GET(getRequest());
    expect(res.status).toBe(401);
    expect(findMany).not.toHaveBeenCalled();
  });

  it("scopes the query to the user, the lookback window, and gym days", async () => {
    sessions();
    await GET(getRequest());
    const { where } = findMany.mock.calls[0][0];
    expect(where.userId).toBe(TEST_USER_ID);
    expect(where.OR).toBeDefined();
    // 60 days before the start of this week (2026-12-06)
    expect(where.date.gte).toEqual(day("2026-10-07"));
  });

  it("handles no sessions", async () => {
    sessions();
    const body = await (await GET(getRequest())).json();
    expect(body).toEqual({
      weekDays: Array(7).fill(false),
      daysThisWeek: 0,
      currentStreak: 0,
      meetsWeeklyGoal: false,
      gymDaysCount: 0,
    });
  });

  it("marks this week's days Sunday-first", async () => {
    sessions("2026-12-09", "2026-12-07");
    const body = await (await GET(getRequest())).json();
    expect(body.weekDays).toEqual([false, true, false, true, false, false, false]);
    expect(body.daysThisWeek).toBe(2);
    expect(body.meetsWeeklyGoal).toBe(false);
  });

  it("ignores sessions from earlier weeks when marking this week", async () => {
    sessions("2026-12-05", "2026-12-06");
    const body = await (await GET(getRequest())).json();
    expect(body.weekDays[0]).toBe(true);
    expect(body.daysThisWeek).toBe(1);
  });

  it("counts the current week once it hits the weekly goal", async () => {
    sessions("2026-12-08", "2026-12-07", "2026-12-06");
    const body = await (await GET(getRequest())).json();
    expect(body.meetsWeeklyGoal).toBe(true);
    expect(body.currentStreak).toBe(1);
  });

  it("does not break the streak while the current week is still in progress", async () => {
    sessions(
      "2026-12-04", "2026-12-02", "2026-11-30", // week of 11-29
      "2026-11-28", "2026-11-26", "2026-11-24", // week of 11-22
    );
    const body = await (await GET(getRequest())).json();
    expect(body.daysThisWeek).toBe(0);
    expect(body.currentStreak).toBe(2);
    expect(body.gymDaysCount).toBe(6);
  });

  it("stops at the first missed past week", async () => {
    sessions(
      "2026-12-04", "2026-12-02", "2026-11-30", // 11-29: met
      "2026-11-26",                             // 11-22: only 1 -> break
      "2026-11-21", "2026-11-19", "2026-11-17", // 11-15: met, but after the gap
    );
    const body = await (await GET(getRequest())).json();
    expect(body.currentStreak).toBe(1);
  });

  it("adds the current week to the streak when it is also met", async () => {
    sessions(
      "2026-12-08", "2026-12-07", "2026-12-06",
      "2026-12-04", "2026-12-02", "2026-11-30",
    );
    const body = await (await GET(getRequest())).json();
    expect(body.currentStreak).toBe(2);
  });

  it("uses the browser's date for the week, not the server's", async () => {
    // Server day is Wed 12-09, but it's already Sun 12-13 for the user: a new week.
    sessions("2026-12-13", "2026-12-09");
    const body = await (await GET(fromLocalDate(getRequest(), "2026-12-13"))).json();
    expect(body.weekDays).toEqual([true, false, false, false, false, false, false]);
    expect(findMany.mock.calls[0][0].where.date.gte).toEqual(day("2026-10-14"));
  });

  it("falls back to the server's date when the browser sends a malformed one", async () => {
    sessions("2026-12-09");
    const body = await (await GET(fromLocalDate(getRequest(), "2026-13-45"))).json();
    expect(body.weekDays[3]).toBe(true);
  });
});
