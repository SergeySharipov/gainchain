import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { day, getRequest, jsonRequest, signedIn, signedOut, TEST_USER_ID } from "../../../../test/route-helpers";

const m = vi.hoisted(() => ({ requireAuth: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/auth-utils", () => ({ requireAuth: m.requireAuth }));
vi.mock("@/lib/prisma", () => ({
  prisma: { workoutSession: { findFirst: m.findFirst, create: m.create, update: m.update } },
}));

import { GET, POST } from "./route";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 23, 30)); // Dec 10 in UTC
  m.requireAuth.mockResolvedValue(signedIn());
});
afterEach(() => vi.useRealTimers());

describe("GET /api/workout-sessions", () => {
  it("returns the auth error and skips the query when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await GET(getRequest())).status).toBe(401);
    expect(m.findFirst).not.toHaveBeenCalled();
  });

  it("looks up the requested day for this user only", async () => {
    m.findFirst.mockResolvedValue({ id: "s1" });
    const res = await GET(getRequest("http://localhost/api/workout-sessions?date=2026-12-01"));
    expect(await res.json()).toEqual({ id: "s1" });
    expect(m.findFirst.mock.calls[0][0].where).toEqual({ userId: TEST_USER_ID, date: day("2026-12-01") });
  });

  it("defaults to the local day", async () => {
    m.findFirst.mockResolvedValue(null);
    const res = await GET(getRequest());
    expect(await res.json()).toBeNull();
    expect(m.findFirst.mock.calls[0][0].where.date).toEqual(day("2026-12-09"));
  });
});

describe("POST /api/workout-sessions", () => {
  const post = (body: unknown) => POST(jsonRequest(body));

  it("returns the auth error and creates nothing when signed out", async () => {
    m.requireAuth.mockResolvedValue(signedOut());
    expect((await post({})).status).toBe(401);
    expect(m.create).not.toHaveBeenCalled();
  });

  it("creates a session for today, not attended, with 201", async () => {
    m.findFirst.mockResolvedValue(null);
    m.create.mockResolvedValue({ id: "new" });
    const res = await post({});
    expect(res.status).toBe(201);
    expect(m.create.mock.calls[0][0].data).toEqual({ userId: TEST_USER_ID, date: day("2026-12-09"), attended: false });
  });

  it("creates a session for a given day with the attended flag", async () => {
    m.findFirst.mockResolvedValue(null);
    m.create.mockResolvedValue({ id: "new" });
    await post({ date: "2026-12-01", attended: true });
    expect(m.create.mock.calls[0][0].data).toEqual({ userId: TEST_USER_ID, date: day("2026-12-01"), attended: true });
  });

  it("tolerates an empty or invalid body", async () => {
    m.findFirst.mockResolvedValue(null);
    m.create.mockResolvedValue({ id: "new" });
    expect((await POST(jsonRequest("not json"))).status).toBe(201);
  });

  it("ignores a non-boolean attended value", async () => {
    m.findFirst.mockResolvedValue(null);
    m.create.mockResolvedValue({ id: "new" });
    await post({ attended: "yes" });
    expect(m.create.mock.calls[0][0].data.attended).toBe(false);
  });

  describe("when the day already has a session", () => {
    const existing = { id: "s1", attended: false };
    beforeEach(() => m.findFirst.mockResolvedValue(existing));

    it("looks for it among this user's sessions", async () => {
      await post({ date: "2026-12-01" });
      expect(m.findFirst.mock.calls[0][0].where).toEqual({ userId: TEST_USER_ID, date: day("2026-12-01") });
    });

    it("returns it unchanged when attended is not sent", async () => {
      const res = await post({});
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(existing);
      expect(m.update).not.toHaveBeenCalled();
      expect(m.create).not.toHaveBeenCalled();
    });

    it("returns it unchanged when attended already matches", async () => {
      await post({ attended: false });
      expect(m.update).not.toHaveBeenCalled();
    });

    it("updates attended when it differs", async () => {
      m.update.mockResolvedValue({ id: "s1", attended: true });
      const res = await post({ attended: true });
      expect(await res.json()).toEqual({ id: "s1", attended: true });
      expect(m.update.mock.calls[0][0]).toMatchObject({ where: { id: "s1" }, data: { attended: true } });
      expect(m.create).not.toHaveBeenCalled();
    });
  });
});
