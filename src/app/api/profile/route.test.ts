import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { day, fromLocalDate, jsonRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../test/route-helpers";

const { requireAuth, findUnique, update, deleteMany, clearAuthCookies, findFirst, createMany, transaction } = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  findUnique: vi.fn(),
  update: vi.fn(),
  deleteMany: vi.fn(),
  clearAuthCookies: vi.fn((response: Response) => response),
  findFirst: vi.fn(),
  createMany: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("@/lib/auth-utils", () => ({ requireAuth }));
vi.mock("@/lib/auth-cookies", () => ({ clearAuthCookies }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique, update, deleteMany },
    weeklyGoalChange: { findFirst, createMany },
    $transaction: transaction,
  },
}));

import { DELETE, PATCH } from "./route";

// Thursday 2026-12-10: this week started Sun 12-06, the next starts Sun 12-13.
const patch = (body: unknown) => PATCH(fromLocalDate(jsonRequest(body, "PATCH"), "2026-12-10"));
const savedGoal = (weeklyTarget?: number) =>
  findUnique.mockResolvedValue({ settings: weeklyTarget == null ? {} : { weeklyTarget } });
const recorded = () => createMany.mock.calls[0]?.[0].data;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 10, 12));
  requireAuth.mockResolvedValue(signedIn());
  update.mockImplementation(async ({ data }) => ({ id: TEST_USER_ID, ...data }));
  createMany.mockResolvedValue({ count: 1 });
  transaction.mockImplementation((ops: Promise<unknown>[]) => Promise.all(ops));
  findFirst.mockResolvedValue(null);
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("PATCH /api/profile weekly goal", () => {
  it("saves the new goal and records it from next Sunday", async () => {
    savedGoal(3);
    findFirst.mockResolvedValue({ id: "change-1" });
    const res = await patch({ settings: { weeklyTarget: 4 } });
    expect(res.status).toBe(200);
    expect((await res.json()).settings).toEqual({ weeklyTarget: 4 });
    expect(recorded()).toEqual([
      { userId: TEST_USER_ID, effectiveWeek: day("2026-12-13"), target: 4 },
    ]);
  });

  it("keeps the goal it replaces for this week and earlier on the first change", async () => {
    savedGoal(3);
    await patch({ settings: { weeklyTarget: 5 } });
    expect(recorded()).toEqual([
      { userId: TEST_USER_ID, effectiveWeek: day("2026-12-06"), target: 3 },
      { userId: TEST_USER_ID, effectiveWeek: day("2026-12-13"), target: 5 },
    ]);
  });

  it("records only the new goal when none was set before", async () => {
    savedGoal();
    await patch({ settings: { weeklyTarget: 2 } });
    expect(recorded()).toEqual([
      { userId: TEST_USER_ID, effectiveWeek: day("2026-12-13"), target: 2 },
    ]);
  });

  it("records nothing when the goal is unchanged or not part of the update", async () => {
    savedGoal(3);
    await patch({ settings: { weeklyTarget: 3 } });
    await patch({ name: "Sam" });
    expect(createMany).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(2);
  });

  it("rejects a goal outside 1-7 without saving", async () => {
    const res = await patch({ settings: { weeklyTarget: 8 } });
    expect(res.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
    expect(createMany).not.toHaveBeenCalled();
  });

  it("saves only the goal, dropping anything else in settings", async () => {
    savedGoal(3);
    await patch({ settings: { weeklyTarget: 3, showAICoach: true, junk: "x".repeat(1000) } });
    expect(update.mock.calls[0][0].data).toEqual({ settings: { weeklyTarget: 3 } });
  });

  it("rejects settings without a goal, which would erase the saved one", async () => {
    expect((await patch({ settings: {} })).status).toBe(400);
    expect((await patch({ settings: [] })).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/profile focus", () => {
  it("saves the focus trimmed", async () => {
    const res = await patch({ focus: "  Lose waist, keep muscle.  " });
    expect(res.status).toBe(200);
    expect(update.mock.calls[0][0].data).toEqual({ focus: "Lose waist, keep muscle." });
  });

  it("clears the focus when it is blank or null", async () => {
    await patch({ focus: "   " });
    await patch({ focus: null });
    expect(update.mock.calls.map(([q]) => q.data)).toEqual([{ focus: null }, { focus: null }]);
  });

  it("rejects a focus that is not text or is over 600 characters", async () => {
    expect((await patch({ focus: 42 })).status).toBe(400);
    expect((await patch({ focus: "x".repeat(601) })).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/profile sex", () => {
  it("saves MALE, FEMALE or null", async () => {
    await patch({ sex: "MALE" });
    await patch({ sex: "FEMALE" });
    await patch({ sex: null });
    expect(update.mock.calls.map(([q]) => q.data)).toEqual([
      { sex: "MALE" },
      { sex: "FEMALE" },
      { sex: null },
    ]);
  });

  it("rejects any other value without saving", async () => {
    expect((await patch({ sex: "male" })).status).toBe(400);
    expect((await patch({ sex: "OTHER" })).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/profile dateOfBirth", () => {
  it("saves a YYYY-MM-DD date of birth as that day", async () => {
    const res = await patch({ dateOfBirth: "1994-06-01" });
    expect(res.status).toBe(200);
    expect(update.mock.calls[0][0].data).toEqual({ dateOfBirth: day("1994-06-01") });
  });

  it("clears it with null", async () => {
    await patch({ dateOfBirth: null });
    expect(update.mock.calls[0][0].data).toEqual({ dateOfBirth: null });
  });

  it("rejects ages outside 18-120 on the user's today, and non-dates", async () => {
    // Today is 2026-12-10 for these requests.
    expect((await patch({ dateOfBirth: "2008-12-11" })).status).toBe(400);
    expect((await patch({ dateOfBirth: "1905-12-09" })).status).toBe(400);
    expect((await patch({ dateOfBirth: "1994-02-30" })).status).toBe(400);
    expect((await patch({ dateOfBirth: "June 1 1994" })).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/profile name and height", () => {
  it("saves both, taking the height as typed", async () => {
    await patch({ name: "Sam", heightCm: "180.5" });
    expect(update.mock.calls[0][0].data).toEqual({ name: "Sam", heightCm: 180.5 });
  });

  it("clears them with null, or an empty name", async () => {
    await patch({ name: null, heightCm: null });
    await patch({ name: "" });
    expect(update.mock.calls.map(([q]) => q.data)).toEqual([
      { name: null, heightCm: null },
      { name: null },
    ]);
  });

  it.each([
    [{ name: 5 }],
    [{ name: "n".repeat(101) }],
    [{ heightCm: 0 }],
    [{ heightCm: 301 }],
    [{ heightCm: "tall" }],
    [{}],
    [{ email: "other@example.com" }],
    ["{not json"],
  ])("rejects %j without saving", async (body) => {
    expect((await patch(body)).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/profile", () => {
  it("deletes only the signed-in user and signs them out", async () => {
    const res = await DELETE();
    expect(res.status).toBe(204);
    expect(deleteMany).toHaveBeenCalledExactlyOnceWith({ where: { id: TEST_USER_ID } });
    expect(clearAuthCookies).toHaveBeenCalledOnce();
  });

  it("deletes nothing when signed out", async () => {
    requireAuth.mockResolvedValue(signedOut());
    expect((await DELETE()).status).toBe(401);
    expect(deleteMany).not.toHaveBeenCalled();
  });
});
