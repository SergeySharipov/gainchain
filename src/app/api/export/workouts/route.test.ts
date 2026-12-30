import { beforeEach, describe, expect, it, vi } from "vitest";
import { day, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const m = vi.hoisted(() => ({ requireAuth: vi.fn(), findMany: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({ prisma: { workoutSession: { findMany: m.findMany } } }));

import { GET } from "./route";

beforeEach(() => {
  m.requireAuth.mockResolvedValue(signedIn());
  m.findMany.mockResolvedValue([]);
});

describe("GET /api/export/workouts", () => {
  it("returns the auth error when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await GET()).status).toBe(401);
    expect(m.findMany).not.toHaveBeenCalled();
  });

  it("reads only the user's own completed sets", async () => {
    await GET();
    const query = m.findMany.mock.calls[0][0];
    expect(query.where).toEqual({ userId: TEST_USER_ID });
    expect(query.select.exerciseLogs.select.sets.where).toEqual({ completed: true });
  });

  it("writes one row per set, with a timed set's value under Seconds", async () => {
    m.findMany.mockResolvedValue([
      {
        date: day("2026-12-01"),
        exerciseLogs: [
          {
            exercise: { name: "Barbell Squat", muscleGroup: "LEGS", isTimeBased: false, loadType: "TOTAL" },
            sets: [
              { setNumber: 1, weight: 135, reps: 8, difficulty: "WARMUP" },
              { setNumber: 2, weight: 182.5, reps: 5, difficulty: "HARD" },
            ],
          },
          {
            exercise: { name: "Plank", muscleGroup: "ABS", isTimeBased: true, loadType: "BODYWEIGHT" },
            sets: [{ setNumber: 1, weight: null, reps: 60, difficulty: "NORMAL" }],
          },
        ],
      },
    ]);
    const res = await GET();
    expect(res.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await res.text()).trim().split("\r\n")).toEqual([
      "Date,Exercise,Muscle group,Set,Weight (lb),Weight type,Reps,Seconds,Difficulty",
      "2026-12-01,Barbell Squat,Legs,1,135,total,8,,warmup",
      "2026-12-01,Barbell Squat,Legs,2,182.5,total,5,,hard",
      "2026-12-01,Plank,Abs,1,,added,,60,normal",
    ]);
  });
});
