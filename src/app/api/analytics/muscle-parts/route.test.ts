import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  day,
  fromLocalDate,
  getRequest,
  params,
  signedIn,
  signedOut,
  TEST_USER_ID,
} from "../../../../../test/route-helpers";

const m = vi.hoisted(() => ({ requireAuth: vi.fn(), findLogs: vi.fn(), findSessions: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    exerciseLog: { findMany: m.findLogs },
    workoutSession: { findMany: m.findSessions },
  },
}));

import { GET as getHistory } from "./[part]/route";
import { GET } from "./route";

const URL = "http://localhost/api/analytics/muscle-parts";
const get = (query = "") => GET(fromLocalDate(getRequest(`${URL}${query}`), "2026-12-30"));
const history = (part: string) =>
  getHistory(fromLocalDate(getRequest(`${URL}/${part}`), "2026-12-30"), params({ part }));
const log = (name: string, muscleGroup: string, date: string) => ({
  exercise: { name, muscleGroup },
  session: { date: day(date) },
});

beforeEach(() => {
  vi.clearAllMocks();
  m.requireAuth.mockResolvedValue(signedIn());
  m.findLogs.mockResolvedValue([]);
  m.findSessions.mockResolvedValue([]);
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

  it("leaves out the day in `before` and later", async () => {
    await get("?before=2026-12-15");
    expect(m.findLogs.mock.calls[0][0].where.session.date).toEqual({ lt: day("2026-12-15") });
  });

  it("rejects a day that doesn't exist", async () => {
    expect((await get("?before=2026-02-31")).status).toBe(400);
    expect(m.findLogs).not.toHaveBeenCalled();
  });
});

describe("GET /api/analytics/muscle-parts/[part]", () => {
  it("returns the auth error when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await history("LATS")).status).toBe(401);
    expect(m.findSessions).not.toHaveBeenCalled();
  });

  it("rejects an unknown part", async () => {
    expect((await history("CHEST")).status).toBe(404);
    expect(m.findSessions).not.toHaveBeenCalled();
  });

  it("lists the days with the exercises that trained the part", async () => {
    m.findSessions.mockResolvedValue([
      {
        date: day("2026-12-14"),
        exerciseLogs: [
          { id: "l1", exercise: { name: "Parallel Bar Chest Dips" }, _count: { sets: 3 } },
        ],
      },
    ]);
    expect(await (await history("LOWER_CHEST")).json()).toEqual([
      { date: "2026-12-14", exercises: [{ id: "l1", name: "Parallel Bar Chest Dips", sets: 3 }] },
    ]);

    const query = m.findSessions.mock.calls[0][0];
    expect(query.where.userId).toBe(TEST_USER_ID);
    const { exercise, sets } = query.where.exerciseLogs.some;
    expect(sets).toEqual({ some: { completed: true } });
    expect(exercise.OR).toContainEqual({ name: "Decline Barbell Bench Press", muscleGroup: "CHEST" });
    expect(exercise.OR).not.toContainEqual({ name: "Barbell Bench Press", muscleGroup: "CHEST" });
  });

  it("includes exercises of another group that train the part", async () => {
    await history("HAMSTRINGS");
    const { exercise } = m.findSessions.mock.calls[0][0].where.exerciseLogs.some;
    expect(exercise.OR).toContainEqual({ name: "Deadlift", muscleGroup: "BACK" });
    expect(exercise.OR).toContainEqual({ name: "Seated Leg Curl", muscleGroup: "LEGS" });
  });
});
