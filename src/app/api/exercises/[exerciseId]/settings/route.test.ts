import { beforeEach, describe, expect, it, vi } from "vitest";
import { getRequest, jsonRequest, params, signedIn, signedOut, TEST_USER_ID } from "../../../../../../test/route-helpers";

const m = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  settingFindUnique: vi.fn(),
  upsert: vi.fn(),
  exerciseFindUnique: vi.fn(),
}));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    userExerciseSetting: { findUnique: m.settingFindUnique, upsert: m.upsert },
    exercise: { findUnique: m.exerciseFindUnique },
  },
}));

import { GET, PUT } from "./route";

const ctx = params({ exerciseId: "ex1" });
const key = { userId_exerciseId: { userId: TEST_USER_ID, exerciseId: "ex1" } };
const put = (body: unknown) => PUT(jsonRequest(body, "PUT"), ctx);

beforeEach(() => {
  m.requireAuth.mockResolvedValue(signedIn());
  m.settingFindUnique.mockResolvedValue(null);
  m.exerciseFindUnique.mockResolvedValue({ loadType: "TOTAL" });
  m.upsert.mockResolvedValue({ startingWeight: 45, note: "Seat 4" });
});

describe("GET /api/exercises/[exerciseId]/settings", () => {
  it("returns the auth error when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await GET(getRequest(), ctx)).status).toBe(401);
    expect(m.settingFindUnique).not.toHaveBeenCalled();
  });

  it("returns no starting weight or note for an exercise never set up", async () => {
    const res = await GET(getRequest(), ctx);
    expect(await res.json()).toEqual({ startingWeight: 0, note: null });
  });

  it("returns the user's own starting weight and note", async () => {
    m.settingFindUnique.mockResolvedValue({ startingWeight: 45, note: "Seat 4" });
    const res = await GET(getRequest(), ctx);
    expect(await res.json()).toEqual({ startingWeight: 45, note: "Seat 4" });
    expect(m.settingFindUnique.mock.calls[0][0].where).toEqual(key);
  });
});

describe("PUT /api/exercises/[exerciseId]/settings", () => {
  it("returns the auth error and saves nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await put({ startingWeight: 45 })).status).toBe(401);
    expect(m.upsert).not.toHaveBeenCalled();
  });

  it("returns 404 for an exercise that does not exist", async () => {
    m.exerciseFindUnique.mockResolvedValue(null);
    expect((await put({ startingWeight: 45 })).status).toBe(404);
    expect(m.upsert).not.toHaveBeenCalled();
  });

  it("saves the starting weight for this user only", async () => {
    const res = await put({ startingWeight: 45 });
    expect(await res.json()).toEqual({ startingWeight: 45, note: "Seat 4" });
    expect(m.upsert.mock.calls[0][0]).toMatchObject({
      where: key,
      create: { userId: TEST_USER_ID, exerciseId: "ex1", startingWeight: 45 },
      update: { startingWeight: 45 },
    });
  });

  it("leaves the field that wasn't sent alone", async () => {
    await put({ startingWeight: 45 });
    await put({ note: "Seat 4" });
    expect(m.upsert.mock.calls[0][0].update).toEqual({ startingWeight: 45, note: undefined });
    expect(m.upsert.mock.calls[1][0].update).toEqual({ startingWeight: undefined, note: "Seat 4" });
  });

  it("trims the note and caps it at 1000 characters", async () => {
    await put({ note: `  ${"x".repeat(1500)}  ` });
    expect(m.upsert.mock.calls[0][0].update.note).toBe("x".repeat(1000));
  });

  it.each([[null], [""], ["   "]])("clears the note for %j", async (note) => {
    await put({ note });
    expect(m.upsert.mock.calls[0][0].update.note).toBeNull();
  });

  it("saves a note on any kind of exercise", async () => {
    m.exerciseFindUnique.mockResolvedValue({ loadType: "PER_DUMBBELL" });
    expect((await put({ note: "Seat 4" })).status).toBe(200);
  });

  it.each([[{}], [{ note: 5 }]])("refuses %j", async (body) => {
    expect((await put(body)).status).toBe(400);
    expect(m.upsert).not.toHaveBeenCalled();
  });

  it.each([[-5], ["45"], [20_000]])("refuses %j", async (startingWeight) => {
    expect((await put({ startingWeight })).status).toBe(400);
    expect(m.upsert).not.toHaveBeenCalled();
  });

  it("refuses a starting weight on a dumbbell exercise but lets it be cleared", async () => {
    m.exerciseFindUnique.mockResolvedValue({ loadType: "PER_DUMBBELL" });
    expect((await put({ startingWeight: 45 })).status).toBe(400);
    expect((await put({ startingWeight: 0 })).status).toBe(200);
  });
});
