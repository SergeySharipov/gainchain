import { beforeEach, describe, expect, it, vi } from "vitest";
import { jsonRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const m = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  findMany: vi.fn(),
  findFirst: vi.fn(),
  createMany: vi.fn(),
  create: vi.fn(),
}));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    measurementCategory: {
      findMany: m.findMany,
      findFirst: m.findFirst,
      createMany: m.createMany,
      create: m.create,
    },
  },
}));

import { GET, POST } from "./route";

beforeEach(() => m.requireAuth.mockResolvedValue(signedIn()));

describe("GET /api/measurements/categories", () => {
  it("returns the auth error and skips the query when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await GET()).status).toBe(401);
    expect(m.findMany).not.toHaveBeenCalled();
  });

  it("returns the user's categories without seeding when they exist", async () => {
    const existing = [{ id: "c1", key: "weight" }];
    m.findMany.mockResolvedValue(existing);
    expect(await (await GET()).json()).toEqual(existing);
    expect(m.createMany).not.toHaveBeenCalled();
    expect(m.findMany.mock.calls[0][0].where).toEqual({ userId: TEST_USER_ID });
  });

  it("seeds the four defaults for a new user, then returns them", async () => {
    m.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: "seeded" }]);
    expect(await (await GET()).json()).toEqual([{ id: "seeded" }]);

    const { data } = m.createMany.mock.calls[0][0];
    expect(data.map((d: { key: string }) => d.key)).toEqual(["weight", "biceps", "chest", "waist"]);
    expect(data.every((d: { userId: string }) => d.userId === TEST_USER_ID)).toBe(true);
    expect(data.find((d: { key: string }) => d.key === "waist").gainDirection).toBe("bad");
    expect(data.map((d: { sortOrder: number }) => d.sortOrder)).toEqual([0, 1, 2, 3]);
  });
});

describe("POST /api/measurements/categories", () => {
  beforeEach(() => {
    m.findFirst.mockResolvedValue(null);
    m.create.mockImplementation(async ({ data }) => ({ id: "c-new", ...data }));
  });

  it("returns the auth error and creates nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await POST(jsonRequest({}))).status).toBe(401);
    expect(m.create).not.toHaveBeenCalled();
  });

  it.each([
    ["key", { label: "Neck", unit: "cm" }],
    ["label", { key: "neck", unit: "cm" }],
    ["unit", { key: "neck", label: "Neck" }],
  ])("rejects a missing %s with 400", async (field, body) => {
    const res = await POST(jsonRequest(body));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(new RegExp(`^${field}:`));
    expect(m.create).not.toHaveBeenCalled();
  });

  it("rejects a label that isn't text", async () => {
    expect((await POST(jsonRequest({ key: "neck", label: 5, unit: "cm" }))).status).toBe(400);
    expect(m.create).not.toHaveBeenCalled();
  });

  it("starts at sort order 0 for the first category", async () => {
    const res = await POST(jsonRequest({ key: "neck", label: "Neck", unit: "cm", gainDirection: "good" }));
    expect(await res.json()).toMatchObject({ userId: TEST_USER_ID, key: "neck", sortOrder: 0, gainDirection: "good" });
  });

  it("appends after the highest existing sort order, looked up for this user", async () => {
    m.findFirst.mockResolvedValue({ sortOrder: 3 });
    await POST(jsonRequest({ key: "neck", label: "Neck", unit: "cm" }));
    expect(m.findFirst.mock.calls[0][0].where).toEqual({ userId: TEST_USER_ID });
    expect(m.create.mock.calls[0][0].data.sortOrder).toBe(4);
  });

  it.each([[undefined], ["amazing"], [5]])("falls back to neutral for gain direction %s", async (gainDirection) => {
    await POST(jsonRequest({ key: "neck", label: "Neck", unit: "cm", gainDirection }));
    expect(m.create.mock.calls[0][0].data.gainDirection).toBe("neutral");
  });
});
