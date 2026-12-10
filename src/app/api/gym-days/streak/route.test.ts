import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { day, fromLocalDate, getRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const { requireAuth, findMany, findUnique, findGoalChanges } = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  findMany: vi.fn(),
  findUnique: vi.fn(),
  findGoalChanges: vi.fn(),
}));
vi.mock("@/lib/auth-utils", () => ({ requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    workoutSession: { findMany },
    user: { findUnique },
    weeklyGoalChange: { findMany: findGoalChanges },
  },
}));

import { GET } from "./route";

// Wednesday 2026-12-09; the current week runs Sun 12-06 .. Sat 12-12.
const sessions = (...dates: string[]) =>
  findMany.mockResolvedValue([...dates].sort().map((d) => ({ date: day(d) })));
const weeklyGoal = (weeklyTarget?: number) =>
  findUnique.mockResolvedValue({ settings: weeklyTarget == null ? {} : { weeklyTarget } });
const goalChanges = (...changes: [string, number][]) =>
  findGoalChanges.mockResolvedValue(changes.map(([w, target]) => ({ effectiveWeek: day(w), target })));
const get = async () => (await GET(getRequest())).json();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 12));
  requireAuth.mockResolvedValue(signedIn());
  weeklyGoal(3);
  goalChanges();
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("GET /api/gym-days/streak", () => {
  it("returns the auth error and skips the query when signed out", async () => {
    requireAuth.mockResolvedValue(signedOut());
    const res = await GET(getRequest());
    expect(res.status).toBe(401);
    expect(findMany).not.toHaveBeenCalled();
  });

  it("scopes the queries to the user and gym days, over all history", async () => {
    sessions();
    await GET(getRequest());
    const { where } = findMany.mock.calls[0][0];
    expect(where.userId).toBe(TEST_USER_ID);
    expect(where.OR).toBeDefined();
    expect(where.date).toBeUndefined();
    expect(findUnique.mock.calls[0][0].where).toEqual({ id: TEST_USER_ID });
    expect(findGoalChanges.mock.calls[0][0].where).toEqual({ userId: TEST_USER_ID });
  });

  it("handles no sessions", async () => {
    sessions();
    expect(await get()).toEqual({
      weekDays: Array(7).fill(false),
      daysThisWeek: 0,
      weeklyGoal: 3,
      currentStreak: 0,
      meetsWeeklyGoal: false,
      gymDaysCount: 0,
      weeksOnGoal: 0,
      xp: 0,
      level: 1,
      xpIntoLevel: 0,
      xpForNextLevel: 8,
      pauseUsedThisMonth: false,
      lastPausedWeek: null,
    });
  });

  it("marks this week's days Sunday-first", async () => {
    sessions("2026-12-09", "2026-12-07");
    const body = await get();
    expect(body.weekDays).toEqual([false, true, false, true, false, false, false]);
    expect(body.daysThisWeek).toBe(2);
    expect(body.meetsWeeklyGoal).toBe(false);
  });

  it("ignores sessions from earlier weeks when marking this week", async () => {
    sessions("2026-12-05", "2026-12-06");
    const body = await get();
    expect(body.weekDays[0]).toBe(true);
    expect(body.daysThisWeek).toBe(1);
  });

  it("counts the current week once it hits the weekly goal", async () => {
    sessions("2026-12-08", "2026-12-07", "2026-12-06");
    const body = await get();
    expect(body.meetsWeeklyGoal).toBe(true);
    expect(body.currentStreak).toBe(1);
    expect(body.weeksOnGoal).toBe(1);
  });

  it("does not break the streak while the current week is still in progress", async () => {
    sessions(
      "2026-12-04", "2026-12-02", "2026-11-30", // week of 11-29
      "2026-11-28", "2026-11-26", "2026-11-24", // week of 11-22
    );
    const body = await get();
    expect(body.daysThisWeek).toBe(0);
    expect(body.currentStreak).toBe(2);
    expect(body.gymDaysCount).toBe(6);
  });

  it("pauses the first missed week of a month instead of breaking", async () => {
    sessions(
      "2026-12-04", "2026-12-02", "2026-11-30", // 11-29: met
      "2026-11-26",                             // 11-22: missed, November's pause
      "2026-11-21", "2026-11-19", "2026-11-17", // 11-15: met
    );
    const body = await get();
    expect(body.currentStreak).toBe(2);
    expect(body.lastPausedWeek).toBe("2026-11-22");
    // This week counts toward December, which still has its pause.
    expect(body.pauseUsedThisMonth).toBe(false);
  });

  it("breaks the streak at a second missed week in the same month", async () => {
    sessions(
      "2026-12-04", "2026-12-02", "2026-11-30", // 11-29: met
      "2026-11-26",                             // 11-22: missed, breaks
      "2026-11-21", "2026-11-19", "2026-11-17", // 11-15: met
      "2026-11-12",                             // 11-08: missed, paused
      "2026-11-05", "2026-11-03", "2026-11-02", // 11-01: met
    );
    const body = await get();
    expect(body.currentStreak).toBe(1);
    expect(body.lastPausedWeek).toBe("2026-11-08");
  });

  it("reports this month's pause as used once a week in it was paused", async () => {
    // Sun 12-20: the week of 12-13 was missed and took December's pause.
    sessions("2026-12-08", "2026-12-07", "2026-12-06");
    const body = await (await GET(fromLocalDate(getRequest(), "2026-12-20"))).json();
    expect(body.lastPausedWeek).toBe("2026-12-13");
    expect(body.pauseUsedThisMonth).toBe(true);
    expect(body.currentStreak).toBe(1);
  });

  it("adds the current week to the streak when it is also met", async () => {
    sessions(
      "2026-12-08", "2026-12-07", "2026-12-06",
      "2026-12-04", "2026-12-02", "2026-11-30",
    );
    const body = await get();
    expect(body.currentStreak).toBe(2);
  });

  it("gives 10 XP per gym day and 20 per week on goal, and the level from them", async () => {
    sessions(
      "2026-12-08", "2026-12-07", "2026-12-06", // this week: met
      "2026-12-04", "2026-12-02", "2026-11-30", // 11-29: met
      "2026-11-26",                             // 11-22: missed
    );
    const body = await get();
    expect(body.xp).toBe(7 * 10 + 2 * 20);
    expect(body.weeksOnGoal).toBe(2);
    // Level 6 starts at 89 XP, level 7 at 118.
    expect(body).toMatchObject({ level: 6, xpIntoLevel: 21, xpForNextLevel: 29 });
  });

  it("judges weeks by the goal they had, not a later change", async () => {
    // 2 a week until the goal went up to 4 from this week.
    weeklyGoal(4);
    goalChanges(["2026-11-29", 2], ["2026-12-06", 4]);
    sessions("2026-12-02", "2026-11-30", "2026-12-07", "2026-12-08", "2026-12-09");
    const body = await get();
    expect(body.weeklyGoal).toBe(4);
    expect(body.meetsWeeklyGoal).toBe(false);
    expect(body.currentStreak).toBe(1);
    expect(body.xp).toBe(5 * 10 + 20);
  });

  it("keeps a goal changed this week from applying until next Sunday", async () => {
    weeklyGoal(4);
    goalChanges(["2026-12-06", 2], ["2026-12-13", 4]);
    sessions("2026-12-07", "2026-12-08");
    const body = await get();
    expect(body.weeklyGoal).toBe(2);
    expect(body.meetsWeeklyGoal).toBe(true);
    expect(body.xp).toBe(2 * 10 + 20);
  });

  it("gives no streak or bonus without a weekly goal", async () => {
    weeklyGoal();
    sessions("2026-12-08", "2026-12-07", "2026-12-06");
    const body = await get();
    expect(body).toMatchObject({ weeklyGoal: null, meetsWeeklyGoal: false, currentStreak: 0, xp: 30 });
  });

  it("uses the browser's date for the week, not the server's", async () => {
    // Server day is Wed 12-09, but it's already Sun 12-13 for the user: a new week.
    sessions("2026-12-13", "2026-12-09");
    const body = await (await GET(fromLocalDate(getRequest(), "2026-12-13"))).json();
    expect(body.weekDays).toEqual([true, false, false, false, false, false, false]);
  });

  it("falls back to the server's date when the browser sends a malformed one", async () => {
    sessions("2026-12-09");
    const body = await (await GET(fromLocalDate(getRequest(), "2026-13-45"))).json();
    expect(body.weekDays[3]).toBe(true);
  });
});
