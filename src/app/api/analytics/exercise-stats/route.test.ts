import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { day, fromLocalDate, getRequest, signedIn, signedOut } from "../../../../../test/route-helpers";

const { requireAuth, findSets } = vi.hoisted(() => ({ requireAuth: vi.fn(), findSets: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth }));
vi.mock("@/lib/prisma", () => ({ prisma: { exerciseSet: { findMany: findSets } } }));

import { GET } from "./route";

const get = () =>
  GET(
    fromLocalDate(
      getRequest("http://localhost/api/analytics/exercise-stats?exerciseId=ex-bench&period=year"),
      "2026-12-15",
    ),
  );
const setRow = (weight: number, reps: number, date: string) => ({
  weight,
  reps,
  exerciseLog: { session: { date: day(date) } },
});

beforeEach(() => requireAuth.mockResolvedValue(signedIn()));
afterEach(() => vi.resetAllMocks());

describe("GET /api/analytics/exercise-stats", () => {
  it("says which set the all-time estimated max comes from, even outside the period", async () => {
    const recent = setRow(35, 14, "2026-04-23");
    // The heaviest set (55 × 6) isn't the best estimate; 45 × 20 is.
    findSets
      .mockResolvedValueOnce([recent])
      .mockResolvedValueOnce([setRow(55, 6, "2024-04-16"), setRow(45, 20, "2023-09-10"), recent]);

    const { chartData, summary } = await (await get()).json();

    expect(chartData.map((p: { date: string }) => p.date)).toEqual(["2026-04-23"]);
    expect(summary.maxOneRepMax).toEqual({ value: 75, date: "2023-09-10", set: { weight: 45, reps: 20 } });
    expect(summary.maxWeight).toEqual({ value: 55, date: "2024-04-16" });
  });

  it("has no best set before anything is logged", async () => {
    findSets.mockResolvedValue([]);
    const { summary } = await (await get()).json();
    expect(summary.maxOneRepMax).toEqual({ value: 0, date: "", set: null });
  });

  it("refuses a signed-out request", async () => {
    requireAuth.mockResolvedValue(signedOut());
    expect((await get()).status).toBe(401);
  });
});
