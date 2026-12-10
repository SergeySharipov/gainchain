import { beforeEach, describe, expect, it, vi } from "vitest";
import { day, jsonRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../test/route-helpers";

const m = vi.hoisted(() => ({ requireAuth: vi.fn(), findMany: vi.fn(), upsert: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({ prisma: { bodyMeasurement: { findMany: m.findMany, upsert: m.upsert } } }));

import { GET, POST } from "./route";

beforeEach(() => m.requireAuth.mockResolvedValue(signedIn()));

describe("GET /api/measurements", () => {
  it("returns the auth error and skips the query when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await GET()).status).toBe(401);
    expect(m.findMany).not.toHaveBeenCalled();
  });

  it("reads only the user's rows, oldest first", async () => {
    m.findMany.mockResolvedValue([]);
    expect(await (await GET()).json()).toEqual({});
    expect(m.findMany).toHaveBeenCalledWith({ where: { userId: TEST_USER_ID }, orderBy: { date: "asc" } });
  });

  it("groups entries by type with date-only strings", async () => {
    m.findMany.mockResolvedValue([
      { id: "1", type: "weight", date: day("2026-12-01"), value: 180, unit: "lb" },
      { id: "2", type: "waist", date: day("2026-12-01"), value: 34, unit: "in" },
      { id: "3", type: "weight", date: day("2026-12-08"), value: 178.5, unit: "lb" },
    ]);
    expect(await (await GET()).json()).toEqual({
      weight: [
        { id: "1", date: "2026-12-01", value: 180, unit: "lb" },
        { id: "3", date: "2026-12-08", value: 178.5, unit: "lb" },
      ],
      waist: [{ id: "2", date: "2026-12-01", value: 34, unit: "in" }],
    });
  });
});

describe("POST /api/measurements", () => {
  beforeEach(() => {
    m.upsert.mockImplementation(async ({ create }) => ({ id: "m1", ...create }));
  });

  it("returns the auth error and writes nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await POST(jsonRequest({}))).status).toBe(401);
    expect(m.upsert).not.toHaveBeenCalled();
  });

  it.each([
    ["type", { value: 1, unit: "lb", date: "2026-12-01" }],
    ["value", { type: "weight", unit: "lb", date: "2026-12-01" }],
    ["unit", { type: "weight", value: 1, date: "2026-12-01" }],
    ["date", { type: "weight", value: 1, unit: "lb" }],
  ])("rejects a missing %s with 400", async (field, body) => {
    const res = await POST(jsonRequest(body));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(new RegExp(`^${field}:`));
    expect(m.upsert).not.toHaveBeenCalled();
  });

  it.each([
    ["a value that isn't a number", { value: "heavy" }],
    ["a negative value", { value: -5 }],
    ["a date that isn't a day", { date: "2026-02-30" }],
  ])("rejects %s with 400", async (_label, change) => {
    const res = await POST(jsonRequest({ type: "weight", value: 1, unit: "lb", date: "2026-12-01", ...change }));
    expect(res.status).toBe(400);
    expect(m.upsert).not.toHaveBeenCalled();
  });

  it("upserts one entry per user, type and day", async () => {
    const res = await POST(jsonRequest({ type: "weight", value: 179.5, unit: "lb", date: "2026-12-09" }));
    expect(await res.json()).toEqual({ id: "m1", date: "2026-12-09", value: 179.5, unit: "lb" });
    const args = m.upsert.mock.calls[0][0];
    expect(args.where).toEqual({ userId_type_date: { userId: TEST_USER_ID, type: "weight", date: day("2026-12-09") } });
    expect(args.update).toEqual({ value: 179.5, unit: "lb" });
    expect(args.create).toEqual({ userId: TEST_USER_ID, type: "weight", value: 179.5, unit: "lb", date: day("2026-12-09") });
  });

  it("accepts a value of zero", async () => {
    expect((await POST(jsonRequest({ type: "weight", value: 0, unit: "lb", date: "2026-12-09" }))).status).toBe(200);
  });
});
