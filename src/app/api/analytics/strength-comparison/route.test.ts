import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { day, fromLocalDate, getRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const { requireAuth, findExercise, findUser, findWeight, findSets } = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  findExercise: vi.fn(),
  findUser: vi.fn(),
  findWeight: vi.fn(),
  findSets: vi.fn(),
}));
vi.mock("@/lib/auth-utils", () => ({ requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    exercise: { findUnique: findExercise },
    user: { findUnique: findUser },
    bodyMeasurement: { findFirst: findWeight },
    exerciseSet: { findMany: findSets },
  },
}));

import { GET } from "./route";

const get = (exerciseId: string | null = "ex-bench") =>
  GET(
    fromLocalDate(
      getRequest(`http://localhost/api/analytics/strength-comparison${exerciseId ? `?exerciseId=${exerciseId}` : ""}`),
      "2026-12-15",
    ),
  );
const setRow = (weight: number, reps: number, date: string) => ({
  weight,
  reps,
  exerciseLog: { session: { date: day(date) } },
});

beforeEach(() => {
  requireAuth.mockResolvedValue(signedIn());
  findExercise.mockResolvedValue({ name: "Barbell Bench Press" });
  findUser.mockResolvedValue({ sex: "MALE", dateOfBirth: day("1994-06-01") });
  findWeight.mockResolvedValue({ value: 176, unit: "lb", date: day("2026-12-01") });
  findSets.mockResolvedValue([setRow(225, 5, "2026-12-10"), setRow(185, 8, "2026-12-03")]);
});
afterEach(() => vi.clearAllMocks());

describe("GET /api/analytics/strength-comparison", () => {
  it("compares the best recent set with the user's group", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    const { comparison } = await res.json();
    expect(comparison).toMatchObject({
      status: "ok",
      lift: "bench",
      oneRepMax: 262.5,
      fromSet: { weight: 225, reps: 5, date: "2026-12-10" },
      bodyweight: { value: 176, unit: "lb", date: "2026-12-01" },
      age: 32,
      group: { ageBand: { from: 30, to: 34 }, weightClass: { fromKg: 74, toKg: 83 } },
    });
    expect(comparison.percentile).toBeGreaterThan(1);
    expect(comparison.percentile).toBeLessThan(99);
  });

  it("reads only the user's completed sets of 15 reps or fewer from the last 90 days", async () => {
    await get();
    expect(findSets.mock.calls[0][0].where).toEqual({
      completed: true,
      weight: { gt: 0 },
      reps: { gte: 1, lte: 15 },
      exerciseLog: {
        exerciseId: "ex-bench",
        session: { userId: TEST_USER_ID, date: { gte: day("2026-09-16") } },
      },
    });
    expect(findWeight.mock.calls[0][0]).toMatchObject({
      where: { userId: TEST_USER_ID, type: "weight" },
      orderBy: { date: "desc" },
    });
  });

  it("estimates an exercise with a ratio to a competition lift", async () => {
    findExercise.mockResolvedValue({ name: "Dumbbell Bench Press" });
    findSets.mockResolvedValue([setRow(80, 10, "2026-12-10")]);
    const { comparison } = await (await get()).json();
    expect(comparison).toMatchObject({ status: "ok", lift: "bench", estimated: true, oneRepMax: 106.67 });
    expect(comparison.liftOneRepMax).toBeCloseTo(288.3, 1);
    expect(comparison.percentile % 5).toBe(0);
  });

  it("returns no comparison for an exercise that can't be compared", async () => {
    findExercise.mockResolvedValue({ name: "Cable Curl" });
    expect(await (await get()).json()).toEqual({ comparison: null });
    expect(findSets).not.toHaveBeenCalled();
  });

  it("says what's missing when the profile has no sex or date of birth", async () => {
    findUser.mockResolvedValue({ sex: null, dateOfBirth: null });
    expect((await (await get()).json()).comparison).toEqual({
      status: "needs-profile",
      missing: ["sex", "dateOfBirth"],
    });
  });

  it("rejects a missing or unknown exercise and a signed-out user", async () => {
    expect((await get(null)).status).toBe(400);
    findExercise.mockResolvedValue(null);
    expect((await get()).status).toBe(404);
    requireAuth.mockResolvedValue(signedOut());
    expect((await get()).status).toBe(401);
  });
});
