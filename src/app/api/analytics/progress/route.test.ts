import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { day, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const { requireAuth, findSessions, findSets, findUser, findGoalChanges } = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  findSessions: vi.fn(),
  findSets: vi.fn(),
  findUser: vi.fn(),
  findGoalChanges: vi.fn(),
}));
vi.mock("@/lib/auth-utils", () => ({ requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    workoutSession: { findMany: findSessions },
    exerciseSet: { findMany: findSets },
    user: { findUnique: findUser },
    weeklyGoalChange: { findMany: findGoalChanges },
  },
}));

import { GET } from "./route";

// Today is Wed 2026-12-09. For period=1m (4 weeks = 28 days):
//   current period  2026-11-12 .. 2026-12-09  (weeks start 11-12, 11-19, 11-26, 12-03)
//   previous period 2026-10-15 .. 2026-11-11  (weeks start 10-15, 10-22, 10-29, 11-05)
type SetRow = { weight: number | null; reps: number | null };
const s = (weight: number | null, reps: number | null): SetRow => ({ weight, reps });
// The query returns each log's muscle group and its count of completed sets.
const log = (id: string, completedSets: SetRow[], muscleGroup = "CHEST") => ({
  exercise: { name: id, muscleGroup },
  _count: { sets: completedSets.length },
});
const session = (date: string, logs: ReturnType<typeof log>[] = [], attended = false) => ({
  date: day(date),
  attended,
  exerciseLogs: logs,
});
const prRow = (id: string, weight: number, date: string) => ({
  weight,
  reps: 5,
  exerciseLog: { exercise: { id, name: `Exercise ${id}` }, session: { date: day(date) } },
});
// A completed weighted set from the all-time history query.
const liftRow = (id: string, weight: number, reps: number | null, date: string, isTimeBased = false) => ({
  weight,
  reps,
  exerciseLog: {
    exercise: { id, name: `Exercise ${id}`, isTimeBased },
    session: { date: day(date) },
  },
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
  findUser.mockResolvedValue({ settings: {} });
  findGoalChanges.mockResolvedValue([]);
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

  it("counts only completed sets per log", async () => {
    await get("1m");
    const logSelect = findSessions.mock.calls[0][0].select.exerciseLogs.select;
    expect(logSelect._count).toEqual({ select: { sets: { where: { completed: true } } } });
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
    const zero = { gymDays: 0, prs: 0, goalWeeks: null };
    const data = await body();
    expect(data.current).toEqual(zero);
    expect(data.previous).toEqual(zero);
  });

  it("counts gym days per period", async () => {
    findSessions.mockResolvedValue([
      session("2026-10-20", [log("bench", [s(80, 5)])]), // previous period
      session("2026-11-13", [log("bench", [s(100, 5), s(100, 5)])]), // week 0
      session("2026-11-13", [log("row", [s(50, 10)])]), // same day: one gym day
      session("2026-11-20", [], true), // week 1, attended only
      session("2026-12-08", [log("plank", [s(null, 60)])]), // week 3
      session("2026-12-09", [log("bench", [])]), // not attended, no sets: not a gym day
    ]);
    const data = await body();

    expect(data.current).toEqual({ gymDays: 3, prs: 0, goalWeeks: null });
    expect(data.previous).toEqual({ gymDays: 1, prs: 0, goalWeeks: null });
  });

  it("splits on the first day of the current period", async () => {
    findSessions.mockResolvedValue([
      session("2026-11-11", [log("bench", [s(100, 1)])]), // last day of previous
      session("2026-11-12", [log("bench", [s(100, 1)])]), // first day of current
    ]);
    const data = await body();
    expect(data.previous.gymDays).toBe(1);
    expect(data.current.gymDays).toBe(1);
  });
});

describe("GET /api/analytics/progress goal weeks", () => {
  // For 1m the goal weeks are the last 4 Sunday-to-Saturday weeks, this one
  // included: 11-15, 11-22, 11-29, 12-06; the 4 before: 10-18 .. 11-08.
  const attended = (...dates: string[]) =>
    findSessions.mockResolvedValue(dates.map((d) => session(d, [], true)));

  it("judges each week by the goal it had", async () => {
    // 1 a week until the goal went up to 3 from 11-29.
    findUser.mockResolvedValue({ settings: { weeklyTarget: 3 } });
    findGoalChanges.mockResolvedValue([
      { effectiveWeek: day("2026-10-18"), target: 1 },
      { effectiveWeek: day("2026-11-29"), target: 3 },
    ]);
    attended(
      "2026-11-10", "2026-11-12",               // 11-08: met at 1 (11-12 is in the current 28 days)
      "2026-11-16",                             // 11-15: met at 1
      "2026-11-30", "2026-12-01",               // 11-29: 2 of 3, missed
      "2026-12-07", "2026-12-08", "2026-12-09", // this week: met at 3 already
    );
    const data = await body();
    expect(data.current.goalWeeks).toBe(2);
    expect(data.previous.goalWeeks).toBe(1);
  });

  it("uses the saved goal for every week without history", async () => {
    findUser.mockResolvedValue({ settings: { weeklyTarget: 1 } });
    attended("2026-10-20", "2026-11-16", "2026-11-23", "2026-12-01", "2026-12-07");
    const data = await body();
    expect(data.current.goalWeeks).toBe(4);
    expect(data.previous.goalWeeks).toBe(1);
  });

  it("is null without a weekly goal", async () => {
    attended("2026-12-07");
    const data = await body();
    expect(data.current.goalWeeks).toBeNull();
    expect(data.previous.goalWeeks).toBeNull();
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

describe("GET /api/analytics/progress strength trends", () => {
  const lifts = async (period = "1m") => (await body(period)).lifts;

  it("compares a lift done once this period with the last time before it", async () => {
    findSets.mockResolvedValue([
      liftRow("bench", 100, 1, "2026-04-29"),
      liftRow("bench", 90, 1, "2026-12-01"),
    ]);
    expect(await lifts()).toEqual([
      {
        exerciseId: "bench",
        exerciseName: "Exercise bench",
        start: { date: "2026-04-29", oneRepMax: 100 },
        end: { date: "2026-12-01", oneRepMax: 90 },
        points: [
          { date: "2026-04-29", oneRepMax: 100 },
          { date: "2026-12-01", oneRepMax: 90 },
        ],
        daysInPeriod: 1,
      },
    ]);
  });

  it("compares within the period once a lift is done on 2+ days", async () => {
    findSets.mockResolvedValue([
      liftRow("squat", 200, 1, "2026-04-01"),
      liftRow("squat", 100, 1, "2026-11-13"),
      liftRow("squat", 110, 1, "2026-12-08"),
    ]);
    const [trend] = await lifts();
    expect(trend.start).toEqual({ date: "2026-11-13", oneRepMax: 100 });
    expect(trend.end).toEqual({ date: "2026-12-08", oneRepMax: 110 });
    expect(trend.daysInPeriod).toBe(2);
  });

  it("uses each day's best estimated 1RM, rounded to one decimal", async () => {
    findSets.mockResolvedValue([
      liftRow("row", 100, 5, "2026-10-01"), // 116.67
      liftRow("row", 100, 8, "2026-12-01"), // 126.67
      liftRow("row", 120, 1, "2026-12-01"), // 120, lower than the 8-rep set
    ]);
    const [trend] = await lifts();
    expect(trend.start.oneRepMax).toBe(116.7);
    expect(trend.end.oneRepMax).toBe(126.7);
  });

  it("leaves out lifts with nothing to compare with", async () => {
    findSets.mockResolvedValue([
      liftRow("old", 100, 5, "2026-09-01"), // nothing in the period
      liftRow("new", 100, 5, "2026-12-01"), // first time ever
    ]);
    expect(await lifts()).toEqual([]);
  });

  it("leaves out time-based exercises and sets without reps", async () => {
    findSets.mockResolvedValue([
      liftRow("plank", 20, 60, "2026-10-01", true),
      liftRow("plank", 25, 60, "2026-12-01", true),
      liftRow("carry", 50, null, "2026-10-01"),
      liftRow("carry", 60, null, "2026-12-01"),
    ]);
    expect(await lifts()).toEqual([]);
  });

  it("ranks by days this period, then sets this period, and keeps the top 5", async () => {
    const rows = [];
    // "twice": 2 days in the period, 2 sets.
    rows.push(liftRow("twice", 100, 1, "2026-11-20"), liftRow("twice", 100, 1, "2026-12-01"));
    // "once-a".."once-e": 1 day in the period, with 1..5 sets that day.
    ["a", "b", "c", "d", "e"].forEach((id, i) => {
      rows.push(liftRow(`once-${id}`, 100, 1, "2026-06-01"));
      for (let n = 0; n <= i; n++) rows.push(liftRow(`once-${id}`, 100, 1, "2026-12-02"));
    });
    // Older sets don't count towards the ranking.
    for (let n = 0; n < 20; n++) rows.push(liftRow("once-a", 100, 1, "2026-06-01"));
    findSets.mockResolvedValue(rows);

    expect((await lifts()).map((l: { exerciseId: string }) => l.exerciseId)).toEqual([
      "twice",
      "once-e",
      "once-d",
      "once-c",
      "once-b",
    ]);
  });

  it("measures the period by the selected length", async () => {
    findSets.mockResolvedValue([
      liftRow("bench", 100, 1, "2026-06-01"),
      liftRow("bench", 110, 1, "2026-10-01"), // in 3m, before 1m
      liftRow("bench", 120, 1, "2026-12-01"),
    ]);
    expect((await lifts("1m"))[0]).toMatchObject({ daysInPeriod: 1, start: { date: "2026-10-01" } });
    expect((await lifts("3m"))[0]).toMatchObject({ daysInPeriod: 2, start: { date: "2026-10-01" } });
  });
});

describe("GET /api/analytics/progress muscle focus", () => {
  it("counts this period's sets per muscle group, most first", async () => {
    findSessions.mockResolvedValue([
      session("2026-11-20", [
        log("squat", [s(100, 5), s(100, 5), s(100, 5)], "LEGS"),
        log("row", [s(50, 10)], "BACK"),
      ]),
      session("2026-12-01", [
        log("pulldown", [s(60, 10), s(60, 10)], "BACK"),
        log("lunge", [s(20, 10)], "LEGS"),
      ]),
    ]);
    expect((await body()).muscleSets).toEqual([
      { muscleGroup: "LEGS", sets: 4 },
      { muscleGroup: "BACK", sets: 3 },
    ]);
  });

  it("ignores the previous period", async () => {
    findSessions.mockResolvedValue([
      session("2026-10-20", [log("bench", [s(80, 5)], "CHEST")]),
      session("2026-12-01", [log("curl", [s(20, 10)], "BICEPS")]),
    ]);
    expect((await body()).muscleSets).toEqual([{ muscleGroup: "BICEPS", sets: 1 }]);
  });

  it("counts this period's sets for every part an exercise trains", async () => {
    findSessions.mockResolvedValue([
      session("2026-10-20", [log("Leg Press", [s(200, 10)], "LEGS")]),
      session("2026-11-20", [log("Romanian Deadlift", [s(100, 8), s(100, 8)], "LEGS")]),
      session("2026-12-01", [
        log("Hip Thrust", [s(100, 8)], "LEGS"),
        log("Barbell Curl", [s(30, 10)], "BICEPS"),
      ]),
    ]);
    expect((await body()).partSets).toEqual([
      { part: "HAMSTRINGS", sets: 2 },
      { part: "GLUTES", sets: 3 },
    ]);
  });

  it("is empty when gym days have no logged sets", async () => {
    findSessions.mockResolvedValue([session("2026-12-01", [], true), session("2026-12-03", [log("bench", [])])]);
    expect((await body()).muscleSets).toEqual([]);
  });
});
