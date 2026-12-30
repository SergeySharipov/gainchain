import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  day,
  fromLocalDate,
  getRequest,
  signedIn,
  signedOut,
  TEST_USER_ID,
} from "../../../../../test/route-helpers";

const m = vi.hoisted(() => ({ requireAuth: vi.fn(), findLogs: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: { exerciseLog: { findMany: m.findLogs } },
}));

import { GET } from "./route";

const URL = "http://localhost/api/analytics/muscle-parts";
const get = () => GET(fromLocalDate(getRequest(URL), "2026-12-30"));
const log = (name: string, muscleGroup: string, date: string) => ({
  exercise: { name, muscleGroup },
  session: { date: day(date) },
});

beforeEach(() => {
  vi.clearAllMocks();
  m.requireAuth.mockResolvedValue(signedIn());
  m.findLogs.mockResolvedValue([]);
});

describe("GET /api/analytics/muscle-parts", () => {
  it("returns the auth error when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await get()).status).toBe(401);
    expect(m.findLogs).not.toHaveBeenCalled();
  });

  it("gives each part the newest date any of its exercises was done", async () => {
    m.findLogs.mockResolvedValue([
      log("Pec Dec", "CHEST", "2026-12-28"),
      log("Romanian Deadlift", "LEGS", "2026-12-27"),
      log("Barbell Bench Press", "CHEST", "2026-12-20"),
      log("Hip Adduction", "LEGS", "2026-12-19"),
    ]);
    expect(await (await get()).json()).toEqual([
      { part: "MID_CHEST", lastDate: "2026-12-28" },
      { part: "HAMSTRINGS", lastDate: "2026-12-27" },
      { part: "GLUTES", lastDate: "2026-12-27" },
    ]);
  });

  it("reads the user's completed sets up to today", async () => {
    await get();
    expect(m.findLogs.mock.calls[0][0].where).toMatchObject({
      session: { userId: TEST_USER_ID, date: { lte: day("2026-12-30") } },
      sets: { some: { completed: true } },
    });
  });
});
