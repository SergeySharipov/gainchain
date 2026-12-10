import { beforeEach, describe, expect, it, vi } from "vitest";
import { day, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const { requireAuth, findMany } = vi.hoisted(() => ({ requireAuth: vi.fn(), findMany: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth }));
vi.mock("@/lib/prisma", () => ({ prisma: { exerciseSet: { findMany } } }));

import { GET } from "./route";

const row = (id: string, weight: number, date: string) => ({
  weight,
  exerciseLog: { exercise: { id, name: `Exercise ${id}` }, session: { date: day(date) } },
});

beforeEach(() => {
  requireAuth.mockResolvedValue(signedIn());
});

describe("GET /api/analytics/recent-prs", () => {
  it("returns the auth error and skips the query when signed out", async () => {
    requireAuth.mockResolvedValue(signedOut());
    expect((await GET()).status).toBe(401);
    expect(findMany).not.toHaveBeenCalled();
  });

  it("only reads this user's completed, weighted sets", async () => {
    findMany.mockResolvedValue([]);
    await GET();
    const { where } = findMany.mock.calls[0][0];
    expect(where.completed).toBe(true);
    expect(where.weight).toEqual({ gt: 0 });
    expect(where.exerciseLog.session.userId).toBe(TEST_USER_ID);
  });

  it("returns an empty list when there are no PRs", async () => {
    findMany.mockResolvedValue([row("a", 100, "2026-12-01")]); // baseline only
    expect(await (await GET()).json()).toEqual([]);
  });

  it("shapes each PR with a `date` field", async () => {
    findMany.mockResolvedValue([row("a", 100, "2026-12-01"), row("a", 105, "2026-12-03")]);
    expect(await (await GET()).json()).toEqual([
      {
        exerciseId: "a",
        exerciseName: "Exercise a",
        weight: 105,
        previousWeight: 100,
        date: "2026-12-03",
      },
    ]);
  });

  it("returns the five most recent PRs, newest first", async () => {
    const rows = [];
    for (let i = 0; i < 7; i++) rows.push(row(`e${i}`, 50, "2026-11-01"));
    for (let i = 0; i < 7; i++) rows.push(row(`e${i}`, 60, `2026-11-${10 + i}`));
    findMany.mockResolvedValue(rows);

    const body = await (await GET()).json();
    expect(body.map((p: { date: string }) => p.date)).toEqual([
      "2026-11-16",
      "2026-11-15",
      "2026-11-14",
      "2026-11-13",
      "2026-11-12",
    ]);
  });
});
