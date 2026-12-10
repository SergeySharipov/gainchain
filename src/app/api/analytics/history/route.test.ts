import { beforeEach, describe, expect, it, vi } from "vitest";
import { day, getRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../../test/route-helpers";

const m = vi.hoisted(() => ({ requireAuth: vi.fn(), findMany: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({ prisma: { workoutSession: { findMany: m.findMany } } }));

import { GET } from "./route";

const get = (query = "") => GET(getRequest(`http://localhost/api/analytics/history${query}`));
const session = (id: string) => ({ id, date: day("2026-12-01"), duration: null, exerciseLogs: [] });

beforeEach(() => {
  m.requireAuth.mockResolvedValue(signedIn());
  m.findMany.mockResolvedValue([]);
});

describe("GET /api/analytics/history", () => {
  it("returns the auth error when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await get()).status).toBe(401);
    expect(m.findMany).not.toHaveBeenCalled();
  });

  it("reads 10 by default, plus one to tell whether there is more", async () => {
    await get();
    expect(m.findMany.mock.calls[0][0]).toMatchObject({ where: { userId: TEST_USER_ID }, take: 11 });
  });

  it("pages from a cursor and reports the next one", async () => {
    m.findMany.mockResolvedValue([session("a"), session("b"), session("c")]);
    const res = await get("?limit=2&cursor=z");
    expect(m.findMany.mock.calls[0][0]).toMatchObject({ take: 3, cursor: { id: "z" }, skip: 1 });
    const body = await res.json();
    expect(body.items.map((i: { id: string }) => i.id)).toEqual(["a", "b"]);
    expect(body.nextCursor).toBe("b");
  });

  it.each([["abc"], ["0"], ["-5"], ["2.5"], ["1000"]])("rejects limit=%s with 400 instead of a 500", async (limit) => {
    const res = await get(`?limit=${limit}`);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/^limit:/);
    expect(m.findMany).not.toHaveBeenCalled();
  });
});
