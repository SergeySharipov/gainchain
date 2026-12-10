import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { day, jsonRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../test/route-helpers";

const m = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  goalFindMany: vi.fn(),
  goalCreate: vi.fn(),
  categoryFindMany: vi.fn(),
  setFindMany: vi.fn(),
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
    bodyMeasurement: { findFirst: m.measurementFindFirst },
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

beforeEach(() => {
  m.requireAuth.mockResolvedValue(signedIn());
  m.categoryFindMany.mockResolvedValue([]);
  m.setFindMany.mockResolvedValue([]);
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
    m.setFindMany.mockResolvedValue([{ weight: 135, reps: 8 }, { weight: 155, reps: 3 }, { weight: null, reps: 10 }]);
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
    expect(where.exerciseLog.exerciseId).toBe("ex1");
    expect(where.exerciseLog.session).toEqual({ userId: TEST_USER_ID, date: { gte: day("2026-11-01") } });
  });

  it("uses the best reps for a REPS goal", async () => {
    m.goalFindMany.mockResolvedValue([goal({ metric: "REPS", targetValue: 20 })]);
    m.setFindMany.mockResolvedValue([{ weight: 50, reps: 12 }, { weight: 40, reps: 15 }]);
    const [result] = await (await GET()).json();
    expect(result).toMatchObject({ currentValue: 15, unit: "reps" });
  });

  it("has no progress without sets, or when the best value is zero", async () => {
    m.goalFindMany.mockResolvedValue([goal()]);
    expect((await (await GET()).json())[0].currentValue).toBeNull();

    m.setFindMany.mockResolvedValue([{ weight: 0, reps: 5 }, { weight: null, reps: 5 }]);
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
    m.measurementFindFirst.mockResolvedValue({ value: 85.5, unit: "in" });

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
    const where = m.measurementFindFirst.mock.calls[0][0].where;
    expect(where).toEqual({ userId: TEST_USER_ID, type: "waist", date: { gte: day("2026-11-01") } });
  });

  describe("measurement start value", () => {
    const waistGoal = () =>
      goal({ type: "MEASUREMENT", exerciseId: null, exercise: null, measurementKey: "waist", metric: "VALUE", targetValue: 80 });

    it("starts from the latest entry on or before the day the goal began", async () => {
      m.goalFindMany.mockResolvedValue([waistGoal()]);
      m.measurementFindFirst
        .mockResolvedValueOnce({ value: 85, unit: "cm" }) // current
        .mockResolvedValueOnce({ value: 90, unit: "cm" }); // baseline

      const [result] = await (await GET()).json();
      expect(result).toMatchObject({ currentValue: 85, startValue: 90 });
      expect(m.measurementFindFirst).toHaveBeenCalledTimes(2);
      expect(m.measurementFindFirst.mock.calls[1][0]).toEqual({
        where: { userId: TEST_USER_ID, type: "waist", date: { lte: day("2026-11-01") } },
        orderBy: { date: "desc" },
      });
    });

    it("falls back to the first entry after the goal began when there is none before", async () => {
      m.goalFindMany.mockResolvedValue([waistGoal()]);
      m.measurementFindFirst
        .mockResolvedValueOnce({ value: 85, unit: "cm" })
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ value: 88, unit: "cm" });

      const [result] = await (await GET()).json();
      expect(result.startValue).toBe(88);
      expect(m.measurementFindFirst.mock.calls[2][0]).toEqual({
        where: { userId: TEST_USER_ID, type: "waist", date: { gt: day("2026-11-01") } },
        orderBy: { date: "asc" },
      });
    });

    it("has no start value without a result, and none for exercise goals", async () => {
      m.goalFindMany.mockResolvedValue([waistGoal(), goal()]);
      const results = await (await GET()).json();
      expect(results.map((r: { startValue: unknown }) => r.startValue)).toEqual([null, null]);
      expect(m.measurementFindFirst).toHaveBeenCalledTimes(1);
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
