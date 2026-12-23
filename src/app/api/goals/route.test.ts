import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { day, jsonRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../test/route-helpers";

const m = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  goalFindMany: vi.fn(),
  goalCreate: vi.fn(),
  categoryFindMany: vi.fn(),
  setFindMany: vi.fn(),
  measurementFindMany: vi.fn(),
  measurementFindFirst: vi.fn(),
  exerciseFindUnique: vi.fn(),
  categoryFindUnique: vi.fn(),
}));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    goal: { findMany: m.goalFindMany, create: m.goalCreate },
    measurementCategory: { findMany: m.categoryFindMany, findUnique: m.categoryFindUnique },
    exercise: { findUnique: m.exerciseFindUnique },
    exerciseSet: { findMany: m.setFindMany },
    bodyMeasurement: { findMany: m.measurementFindMany, findFirst: m.measurementFindFirst },
  },
}));

import { GET, POST } from "./route";

const goal = (over: Record<string, unknown> = {}) => ({
  id: "g1",
  type: "EXERCISE",
  exerciseId: "ex1",
  exercise: { id: "ex1", name: "Bench Press", muscleGroup: "CHEST" },
  measurementKey: null,
  metric: "WEIGHT",
  targetValue: 200,
  startDate: day("2026-11-01"),
  deadline: null,
  createdAt: new Date("2026-11-01T15:00:00Z"),
  ...over,
});

/** A completed set as the goal query returns it, with its session's day. */
const set = (weight: number | null, reps: number | null, date = "2026-11-05") => ({
  weight,
  reps,
  exerciseLog: { session: { date: day(date) } },
});
const entry = (value: number, date: string, unit = "cm") => ({ value, unit, date: day(date) });

beforeEach(() => {
  m.requireAuth.mockResolvedValue(signedIn());
  m.categoryFindMany.mockResolvedValue([]);
  m.setFindMany.mockResolvedValue([]);
  m.measurementFindMany.mockResolvedValue([]);
  m.measurementFindFirst.mockResolvedValue(null);
});

describe("GET /api/goals", () => {
  it("returns the auth error and skips the query when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await GET()).status).toBe(401);
    expect(m.goalFindMany).not.toHaveBeenCalled();
  });

  it("only reads the user's own goals", async () => {
    m.goalFindMany.mockResolvedValue([]);
    expect(await (await GET()).json()).toEqual([]);
    expect(m.goalFindMany.mock.calls[0][0].where).toEqual({ userId: TEST_USER_ID });
  });

  it("uses the best weight since the goal started as progress", async () => {
    m.goalFindMany.mockResolvedValue([goal()]);
    m.setFindMany.mockResolvedValue([set(135, 8), set(155, 3), set(null, 10)]);
    const [result] = await (await GET()).json();

    expect(result).toMatchObject({
      id: "g1",
      exerciseName: "Bench Press",
      muscleGroup: "CHEST",
      currentValue: 155,
      unit: "lb",
      startDate: "2026-11-01",
      deadline: null,
      createdAt: "2026-11-01T15:00:00.000Z",
    });
    const where = m.setFindMany.mock.calls[0][0].where;
    expect(where.completed).toBe(true);
    expect(where.reps).toEqual({ gt: 0 });
    expect(where.exerciseLog.exerciseId).toBe("ex1");
    expect(where.exerciseLog.session).toEqual({ userId: TEST_USER_ID, date: { gte: day("2026-11-01") } });
  });

  it("counts a timed exercise in seconds", async () => {
    const plank = { id: "ex2", name: "Plank", muscleGroup: "ABS", isTimeBased: true };
    m.goalFindMany.mockResolvedValue([goal({ metric: "REPS", exercise: plank }), goal({ metric: "REPS" })]);
    const units = (await (await GET()).json()).map((g: { unit: string }) => g.unit);
    expect(units).toEqual(["s", "reps"]);
  });

  it("uses the best reps for a REPS goal", async () => {
    m.goalFindMany.mockResolvedValue([goal({ metric: "REPS", targetValue: 20 })]);
    m.setFindMany.mockResolvedValue([set(50, 12), set(40, 15)]);
    const [result] = await (await GET()).json();
    expect(result).toMatchObject({ currentValue: 15, unit: "reps" });
  });

  it("has no progress without sets, or when the best value is zero", async () => {
    m.goalFindMany.mockResolvedValue([goal()]);
    expect((await (await GET()).json())[0].currentValue).toBeNull();

    m.setFindMany.mockResolvedValue([set(0, 5), set(null, 5)]);
    expect((await (await GET()).json())[0].currentValue).toBeNull();
  });

  it("formats the deadline as a date-only value", async () => {
    m.goalFindMany.mockResolvedValue([goal({ deadline: day("2027-01-15") })]);
    expect((await (await GET()).json())[0].deadline).toBe("2027-01-15");
  });

  it("takes measurement goals from the latest entry and the category's label and unit", async () => {
    m.goalFindMany.mockResolvedValue([
      goal({ type: "MEASUREMENT", exerciseId: null, exercise: null, measurementKey: "waist", metric: "VALUE", targetValue: 80 }),
    ]);
    m.categoryFindMany.mockResolvedValue([{ key: "waist", label: "Waist", unit: "cm" }]);
    m.measurementFindMany.mockResolvedValue([entry(86, "2026-11-02", "in"), entry(85.5, "2026-11-09", "in")]);

    const [result] = await (await GET()).json();
    expect(result).toMatchObject({
      measurementKey: "waist",
      measurementLabel: "Waist",
      currentValue: 85.5,
      unit: "cm", // the category's unit wins over the entry's
      exerciseName: null,
      muscleGroup: null,
    });
    expect(m.categoryFindMany.mock.calls[0][0].where).toEqual({ userId: TEST_USER_ID, key: { in: ["waist"] } });
    expect(m.measurementFindMany.mock.calls[0][0]).toEqual({
      where: { userId: TEST_USER_ID, type: "waist", date: { gte: day("2026-11-01") } },
      orderBy: { date: "asc" },
    });
  });

  describe("measurement start value", () => {
    const waistGoal = () =>
      goal({ type: "MEASUREMENT", exerciseId: null, exercise: null, measurementKey: "waist", metric: "VALUE", targetValue: 80 });

    it("starts from the latest entry on or before the day the goal began", async () => {
      m.goalFindMany.mockResolvedValue([waistGoal()]);
      m.measurementFindMany.mockResolvedValue([entry(85, "2026-11-09")]);
      m.measurementFindFirst.mockResolvedValueOnce(entry(90, "2026-10-30")); // baseline

      const [result] = await (await GET()).json();
      expect(result).toMatchObject({ currentValue: 85, startValue: 90 });
      expect(m.measurementFindFirst).toHaveBeenCalledTimes(1);
      expect(m.measurementFindFirst.mock.calls[0][0]).toEqual({
        where: { userId: TEST_USER_ID, type: "waist", date: { lte: day("2026-11-01") } },
        orderBy: { date: "desc" },
      });
    });

    it("falls back to the first entry after the goal began when there is none before", async () => {
      m.goalFindMany.mockResolvedValue([waistGoal()]);
      m.measurementFindMany.mockResolvedValue([entry(88, "2026-11-03"), entry(85, "2026-11-09")]);
      m.measurementFindFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(entry(88, "2026-11-03"));

      const [result] = await (await GET()).json();
      expect(result.startValue).toBe(88);
      expect(m.measurementFindFirst.mock.calls[1][0]).toEqual({
        where: { userId: TEST_USER_ID, type: "waist", date: { gt: day("2026-11-01") } },
        orderBy: { date: "asc" },
      });
    });

    it("has no start value without a result, and none for exercise goals", async () => {
      m.goalFindMany.mockResolvedValue([waistGoal(), goal()]);
      const results = await (await GET()).json();
      expect(results.map((r: { startValue: unknown }) => r.startValue)).toEqual([null, null]);
      expect(m.measurementFindFirst).not.toHaveBeenCalled();
    });
  });

  describe("reached day", () => {
    it("is the first session with a set meeting an exercise goal", async () => {
      m.goalFindMany.mockResolvedValue([goal({ metric: "REPS", targetValue: 10 })]);
      m.setFindMany.mockResolvedValue([set(0, 8, "2026-11-05"), set(0, 10, "2026-11-12"), set(0, 11, "2026-11-20")]);

      const [result] = await (await GET()).json();
      expect(result).toMatchObject({ currentValue: 11, reachedAt: "2026-11-12" });
      expect(m.setFindMany.mock.calls[0][0].orderBy).toEqual({ exerciseLog: { session: { date: "asc" } } });
    });

    it("keeps a measurement goal reached after the latest reading slips back", async () => {
      m.goalFindMany.mockResolvedValue([
        goal({ type: "MEASUREMENT", exerciseId: null, exercise: null, measurementKey: "waist", metric: "VALUE", targetValue: 84 }),
      ]);
      m.measurementFindMany.mockResolvedValue([entry(87.5, "2026-11-01"), entry(83.8, "2026-11-20"), entry(84.6, "2026-12-01")]);
      m.measurementFindFirst.mockResolvedValue(entry(87.5, "2026-11-01"));

      const [result] = await (await GET()).json();
      expect(result).toMatchObject({ startValue: 87.5, currentValue: 84.6, reachedAt: "2026-11-20" });
    });

    it("is null until a result meets the target", async () => {
      m.goalFindMany.mockResolvedValue([goal(), goal({ type: "MEASUREMENT", exerciseId: null, exercise: null, measurementKey: "waist", metric: "VALUE", targetValue: 84 })]);
      m.setFindMany.mockResolvedValue([set(155, 3)]);
      m.measurementFindMany.mockResolvedValue([entry(87.5, "2026-11-01")]);
      m.measurementFindFirst.mockResolvedValue(entry(87.5, "2026-11-01"));

      const results = await (await GET()).json();
      expect(results.map((r: { reachedAt: unknown }) => r.reachedAt)).toEqual([null, null]);
    });
  });

  it("falls back to the key as label and skips the category query for exercise-only users", async () => {
    m.goalFindMany.mockResolvedValue([goal()]);
    await GET();
    expect(m.categoryFindMany).not.toHaveBeenCalled();

    m.goalFindMany.mockResolvedValue([
      goal({ type: "MEASUREMENT", exerciseId: null, exercise: null, measurementKey: "neck", metric: "VALUE" }),
    ]);
    const [result] = await (await GET()).json();
    expect(result.measurementLabel).toBe("neck");
    expect(result.currentValue).toBeNull();
  });
});

describe("POST /api/goals", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 9, 23, 30)); // already Dec 10 in UTC
    m.goalCreate.mockResolvedValue({ id: "new-goal" });
    m.exerciseFindUnique.mockResolvedValue({ id: "ex1" });
    m.categoryFindUnique.mockResolvedValue({ id: "cat1" });
  });
  afterEach(() => vi.useRealTimers());

  it("returns the auth error and creates nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await POST(jsonRequest({}))).status).toBe(401);
    expect(m.goalCreate).not.toHaveBeenCalled();
  });

  it.each([
    ["no type", { metric: "WEIGHT", targetValue: 100 }, /^type:/],
    ["an unknown type", { type: "MOOD", metric: "WEIGHT", targetValue: 100 }, /^type:/],
    ["no metric", { type: "EXERCISE", exerciseId: "e", targetValue: 100 }, /^metric:/],
    ["an unknown metric", { type: "EXERCISE", exerciseId: "e", metric: "FOO", targetValue: 100 }, /^metric:/],
    ["a metric of the other kind", { type: "MEASUREMENT", measurementKey: "waist", metric: "REPS", targetValue: 1 }, /^metric:/],
    ["no target", { type: "EXERCISE", exerciseId: "e", metric: "WEIGHT" }, /^targetValue:/],
    ["a target that isn't a number", { type: "EXERCISE", exerciseId: "e", metric: "WEIGHT", targetValue: "lots" }, /^targetValue:/],
    ["a null target", { type: "EXERCISE", exerciseId: "e", metric: "WEIGHT", targetValue: null }, /^targetValue:/],
    ["a bad deadline", { type: "EXERCISE", exerciseId: "e", metric: "WEIGHT", targetValue: 1, deadline: "soon" }, /^deadline:/],
    ["exercise goal without exercise", { type: "EXERCISE", metric: "WEIGHT", targetValue: 100 }, /^exerciseId:/],
    ["measurement goal without key", { type: "MEASUREMENT", metric: "VALUE", targetValue: 80 }, /^measurementKey:/],
  ])("rejects %s with 400", async (_label, body, message) => {
    const res = await POST(jsonRequest(body));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(message);
    expect(m.goalCreate).not.toHaveBeenCalled();
  });

  it("rejects an exercise that doesn't exist with 400 instead of a foreign-key 500", async () => {
    m.exerciseFindUnique.mockResolvedValue(null);
    const res = await POST(jsonRequest({ type: "EXERCISE", exerciseId: "ghost", metric: "WEIGHT", targetValue: 1 }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Unknown exercise" });
    expect(m.goalCreate).not.toHaveBeenCalled();
  });

  it("rejects a measurement the user has no category for", async () => {
    m.categoryFindUnique.mockResolvedValue(null);
    const res = await POST(jsonRequest({ type: "MEASUREMENT", measurementKey: "neck", metric: "VALUE", targetValue: 1 }));
    expect(res.status).toBe(400);
    expect(m.categoryFindUnique).toHaveBeenCalledWith({
      where: { userId_key: { userId: TEST_USER_ID, key: "neck" } },
      select: { id: true },
    });
    expect(m.goalCreate).not.toHaveBeenCalled();
  });

  it("rejects a deadline that has passed, but takes today", async () => {
    const withDeadline = (deadline: string) =>
      POST(jsonRequest({ type: "EXERCISE", exerciseId: "ex1", metric: "REPS", targetValue: 10, deadline }));
    const res = await withDeadline("2026-12-08");
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/^deadline:/);
    expect(m.goalCreate).not.toHaveBeenCalled();
    expect((await withDeadline("2026-12-09")).status).toBe(201);
  });

  it("creates an exercise goal owned by the user, starting on the local day", async () => {
    const res = await POST(
      jsonRequest({ type: "EXERCISE", exerciseId: "ex1", metric: "WEIGHT", targetValue: "225", deadline: "2027-03-01" }),
    );
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: "new-goal" });
    expect(m.goalCreate.mock.calls[0][0].data).toEqual({
      userId: TEST_USER_ID,
      type: "EXERCISE",
      exerciseId: "ex1",
      measurementKey: null,
      metric: "WEIGHT",
      targetValue: 225,
      startDate: day("2026-12-09"),
      deadline: day("2027-03-01"),
    });
  });

  it("accepts a target of zero and no deadline", async () => {
    await POST(jsonRequest({ type: "MEASUREMENT", measurementKey: "waist", metric: "VALUE", targetValue: 0 }));
    const { data } = m.goalCreate.mock.calls[0][0];
    expect(data.targetValue).toBe(0);
    expect(data.deadline).toBeNull();
    expect(data.measurementKey).toBe("waist");
  });
});
