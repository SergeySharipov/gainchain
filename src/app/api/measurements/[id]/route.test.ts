import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { day, jsonRequest, params, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const m = vi.hoisted(() => ({ requireAuth: vi.fn(), findUnique: vi.fn(), update: vi.fn(), del: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: { bodyMeasurement: { findUnique: m.findUnique, update: m.update, deleteMany: m.del } },
}));

import { DELETE, PUT } from "./route";

const ctx = params({ id: "m1" });
const put = (body: unknown) => PUT(jsonRequest(body, "PUT"), ctx);

beforeEach(() => {
  m.requireAuth.mockResolvedValue(signedIn());
  m.findUnique.mockResolvedValue({ id: "m1", userId: TEST_USER_ID });
  m.del.mockResolvedValue({ count: 1 });
  m.update.mockResolvedValue({ id: "m1", date: day("2026-12-09"), value: 180, unit: "lb" });
});

describe("PUT /api/measurements/[id] access control", () => {
  const call = () => put({ value: 1 });

  it("returns the auth error and touches nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await call()).status).toBe(401);
    expect(m.findUnique).not.toHaveBeenCalled();
  });

  it("returns 404 when missing", async () => {
    m.findUnique.mockResolvedValue(null);
    expect((await call()).status).toBe(404);
    expect(m.update).not.toHaveBeenCalled();
  });

  it("returns 404 for another user's entry and leaves it alone", async () => {
    m.findUnique.mockResolvedValue({ id: "m1", userId: "someone-else" });
    expect((await call()).status).toBe(404);
    expect(m.update).not.toHaveBeenCalled();
  });
});

describe("PUT /api/measurements/[id]", () => {
  it("updates value and date and returns the shaped entry", async () => {
    const res = await put({ value: 180, date: "2026-12-09" });
    expect(await res.json()).toEqual({ id: "m1", date: "2026-12-09", value: 180, unit: "lb" });
    expect(m.update).toHaveBeenCalledWith({ where: { id: "m1" }, data: { value: 180, date: day("2026-12-09") } });
  });

  it("changes only what was sent, and a zero value counts", async () => {
    await put({ value: 0 });
    expect(m.update.mock.calls[0][0].data).toEqual({ value: 0 });
    await put({ date: "2026-12-01" });
    expect(m.update.mock.calls[1][0].data).toEqual({ date: day("2026-12-01") });
  });

  it("refuses with 409 to move an entry onto a day that already has one", async () => {
    m.update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", { code: "P2002", clientVersion: "test" }),
    );
    const res = await put({ date: "2026-12-01" });
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/already an entry on that date/);
  });

  it("still fails loudly on other database errors", async () => {
    m.update.mockRejectedValue(new Error("connection lost"));
    await expect(put({ date: "2026-12-01" })).rejects.toThrow("connection lost");
  });

  it.each([
    ["a value that isn't a number", { value: "heavy" }],
    ["a date that isn't a day", { date: "12/01/2026" }],
  ])("rejects %s with 400 and changes nothing", async (_label, body) => {
    expect((await put(body)).status).toBe(400);
    expect(m.findUnique).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
  });

  it("cannot change the owner, type or unit", async () => {
    await put({ userId: "attacker", type: "x", unit: "kg", value: 5 });
    expect(m.update.mock.calls[0][0].data).toEqual({ value: 5 });
  });
});

describe("DELETE /api/measurements/[id]", () => {
  const del = () => DELETE(jsonRequest({}, "DELETE"), ctx);

  it("returns the auth error and touches nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await del()).status).toBe(401);
    expect(m.del).not.toHaveBeenCalled();
  });

  it("deletes only the user's own entry", async () => {
    const res = await del();
    expect(await res.json()).toEqual({ ok: true });
    expect(m.del).toHaveBeenCalledWith({ where: { id: "m1", userId: TEST_USER_ID } });
  });

  it("returns 404 when there was nothing of theirs to delete", async () => {
    m.del.mockResolvedValue({ count: 0 });
    expect((await del()).status).toBe(404);
  });
});
