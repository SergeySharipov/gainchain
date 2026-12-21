import { beforeEach, describe, expect, it, vi } from "vitest";
import { jsonRequest, params, signedIn, signedOut, TEST_USER_ID } from "../../../../../../test/route-helpers";

const m = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  findUnique: vi.fn(),
  update: vi.fn(),
  del: vi.fn(),
  deleteMeasurements: vi.fn(),
  deleteGoals: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    measurementCategory: { findUnique: m.findUnique, update: m.update, delete: m.del },
    bodyMeasurement: { deleteMany: m.deleteMeasurements },
    goal: { deleteMany: m.deleteGoals },
    $transaction: m.transaction,
  },
}));

import { DELETE, PUT } from "./route";

const ctx = params({ id: "c1" });
const put = (body: unknown) => PUT(jsonRequest(body, "PUT"), ctx);

beforeEach(() => {
  m.requireAuth.mockResolvedValue(signedIn());
  m.findUnique.mockResolvedValue({ id: "c1", userId: TEST_USER_ID, key: "neck_1" });
  // Each delete returns a marker, so the test can see what went into the transaction.
  m.del.mockImplementation((args) => ["category", args]);
  m.deleteMeasurements.mockImplementation((args) => ["measurements", args]);
  m.deleteGoals.mockImplementation((args) => ["goals", args]);
  m.transaction.mockResolvedValue([]);
  m.update.mockImplementation(async ({ data }) => ({ id: "c1", ...data }));
});

describe.each([
  ["PUT", () => put({ label: "x" })],
  ["DELETE", () => DELETE(jsonRequest({}, "DELETE"), ctx)],
])("%s /api/measurements/categories/[id] access control", (_name, call) => {
  it("returns the auth error and touches nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await call()).status).toBe(401);
    expect(m.findUnique).not.toHaveBeenCalled();
  });

  it("returns 404 when missing", async () => {
    m.findUnique.mockResolvedValue(null);
    expect((await call()).status).toBe(404);
    expect(m.update).not.toHaveBeenCalled();
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it("returns 404 for another user's category and leaves it alone", async () => {
    m.findUnique.mockResolvedValue({ id: "c1", userId: "someone-else" });
    expect((await call()).status).toBe(404);
    expect(m.update).not.toHaveBeenCalled();
    expect(m.transaction).not.toHaveBeenCalled();
  });
});

describe("PUT /api/measurements/categories/[id]", () => {
  it("updates label, unit and a valid gain direction", async () => {
    const res = await put({ label: "Neck", unit: "in", gainDirection: "bad" });
    expect(await res.json()).toEqual({ id: "c1", label: "Neck", unit: "in", gainDirection: "bad" });
  });

  it("ignores empty values and an invalid gain direction", async () => {
    await put({ label: "", unit: "", gainDirection: "sideways" });
    expect(m.update.mock.calls[0][0].data).toEqual({});
  });

  it("cannot change the key or owner", async () => {
    await put({ key: "hacked", userId: "attacker", label: "Ok" });
    expect(m.update.mock.calls[0][0].data).toEqual({ label: "Ok" });
  });
});

describe("DELETE /api/measurements/categories/[id]", () => {
  it("refuses to delete Weight, which strength comparisons read", async () => {
    m.findUnique.mockResolvedValue({ id: "c1", userId: TEST_USER_ID, key: "weight" });
    expect((await DELETE(jsonRequest({}, "DELETE"), ctx)).status).toBe(400);
    expect(m.transaction).not.toHaveBeenCalled();
  });

  it("deletes the category with its entries and goals, all in one transaction", async () => {
    expect(await (await DELETE(jsonRequest({}, "DELETE"), ctx)).json()).toEqual({ ok: true });
    expect(m.transaction).toHaveBeenCalledWith([
      ["measurements", { where: { userId: TEST_USER_ID, type: "neck_1" } }],
      ["goals", { where: { userId: TEST_USER_ID, measurementKey: "neck_1" } }],
      ["category", { where: { id: "c1" } }],
    ]);
  });
});
