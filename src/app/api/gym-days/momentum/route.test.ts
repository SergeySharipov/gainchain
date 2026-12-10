import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { day, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const { requireAuth, findMany } = vi.hoisted(() => ({ requireAuth: vi.fn(), findMany: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth }));
vi.mock("@/lib/prisma", () => ({ prisma: { workoutSession: { findMany } } }));

import { GET } from "./route";

// "Today" is 2026-12-09, so month-to-date is Dec 1-9 vs Nov 1-9.
const sessions = (...dates: string[]) => findMany.mockResolvedValue(dates.map((d) => ({ date: day(d) })));
const get = async () => (await GET()).json();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 12));
  requireAuth.mockResolvedValue(signedIn());
});
afterEach(() => vi.useRealTimers());

describe("GET /api/gym-days/momentum", () => {
  it("returns the auth error and skips the query when signed out", async () => {
    requireAuth.mockResolvedValue(signedOut());
    expect((await GET()).status).toBe(401);
    expect(findMany).not.toHaveBeenCalled();
  });

  it("queries only this user's gym days, oldest first", async () => {
    sessions();
    await GET();
    const args = findMany.mock.calls[0][0];
    expect(args.where.userId).toBe(TEST_USER_ID);
    expect(args.where.OR).toBeDefined();
    expect(args.orderBy).toEqual({ date: "asc" });
  });

  it("returns nulls and zeros with no history", async () => {
    sessions();
    expect(await get()).toEqual({
      sessionsThisMonth: 0,
      sessionsLastMonth: 0,
      typicalGapDays: null,
      daysSinceLast: null,
      gymDayDates: [],
    });
  });

  it("compares month-to-date against the same days of last month", async () => {
    sessions(
      "2026-11-02", "2026-11-09",              // last month, inside Nov 1-9
      "2026-11-10", "2026-11-25",              // last month, past the cutoff
      "2026-12-01", "2026-12-08", "2026-12-09", // this month
    );
    const body = await get();
    expect(body.sessionsLastMonth).toBe(2);
    expect(body.sessionsThisMonth).toBe(3);
    expect(body.gymDayDates).toHaveLength(7);
  });

  it("uses the median of the gaps (odd count)", async () => {
    sessions("2026-12-01", "2026-12-03", "2026-12-04", "2026-12-08"); // gaps 2,1,4
    expect((await get()).typicalGapDays).toBe(2);
  });

  it("rounds the median of an even number of gaps", async () => {
    sessions("2026-12-01", "2026-12-02", "2026-12-06"); // gaps 1,4 -> 2.5
    expect((await get()).typicalGapDays).toBe(3);
  });

  it("is null with a single gym day, but still reports days since", async () => {
    sessions("2026-12-07");
    const body = await get();
    expect(body.typicalGapDays).toBeNull();
    expect(body.daysSinceLast).toBe(2);
  });

  it("only looks at the 10 most recent gaps, so an old layoff is ignored", async () => {
    const dates = ["2026-06-01", "2026-09-09"]; // 100-day layoff
    for (let d = 11; d <= 29; d += 2) dates.push(`2026-09-${d}`); // ten 2-day gaps
    sessions(...dates);
    expect((await get()).typicalGapDays).toBe(2);
  });

  it("counts several sessions on one day as a single gym day for gaps", async () => {
    sessions("2026-12-01", "2026-12-01", "2026-12-04");
    expect((await get()).typicalGapDays).toBe(3);
  });

  it("measures days since the last session against today", async () => {
    sessions("2026-12-09");
    expect((await get()).daysSinceLast).toBe(0);
    sessions("2026-12-02");
    expect((await get()).daysSinceLast).toBe(7);
  });

  it("uses the local day for 'today' late in the evening", async () => {
    vi.setSystemTime(new Date(2026, 11, 9, 23, 45)); // already Dec 10 in UTC
    sessions("2026-12-09");
    expect((await get()).daysSinceLast).toBe(0);
  });
});
