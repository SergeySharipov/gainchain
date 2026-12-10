import { beforeEach, describe, expect, it, vi } from "vitest";

const { auth, findUnique, requestCookies } = vi.hoisted(() => ({
  auth: vi.fn(),
  findUnique: vi.fn(),
  requestCookies: { value: [] as { name: string }[] },
}));

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => requestCookies.value }) }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique } } }));

import { getCurrentUserId, requireAuth } from "./auth-utils";

describe("getCurrentUserId", () => {
  it("returns the session user id", async () => {
    auth.mockResolvedValue({ user: { id: "u1" } });
    expect(await getCurrentUserId()).toBe("u1");
  });

  it("returns null without a session or user id", async () => {
    auth.mockResolvedValue(null);
    expect(await getCurrentUserId()).toBeNull();
    auth.mockResolvedValue({ user: {} });
    expect(await getCurrentUserId()).toBeNull();
  });
});

describe("requireAuth", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    requestCookies.value = [{ name: "authjs.session-token" }, { name: "theme" }];
  });

  /** Names of the cookies a response expires. */
  const expired = (response: Response | null | undefined) =>
    (response?.headers.getSetCookie() ?? [])
      .filter((c) => /expires=Thu, 01 Jan 1970/i.test(c))
      .map((c) => c.split("=")[0]);

  it("rejects with 401 and skips the DB when signed out", async () => {
    auth.mockResolvedValue(null);
    const result = await requireAuth();
    expect(result.userId).toBeNull();
    expect(result.error?.status).toBe(401);
    expect(await result.error?.json()).toEqual({ error: "Unauthorized" });
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("expires an unreadable session cookie along with the 401, leaving other cookies", async () => {
    auth.mockResolvedValue(null);
    expect(expired((await requireAuth()).error)).toEqual(["authjs.session-token"]);
  });

  it("rejects a stale session whose user no longer exists", async () => {
    auth.mockResolvedValue({ user: { id: "ghost" } });
    findUnique.mockResolvedValue(null);
    const result = await requireAuth();
    expect(result.userId).toBeNull();
    expect(result.error?.status).toBe(401);
    expect(await result.error?.json()).toEqual({ error: "Unauthorized (Session Stale)" });
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: "ghost" },
      select: { id: true, passwordChangedAt: true },
    });
    expect(expired(result.error)).toEqual(["authjs.session-token"]);
  });

  it("returns the user id for a valid session", async () => {
    auth.mockResolvedValue({ user: { id: "u1" } });
    findUnique.mockResolvedValue({ id: "u1", passwordChangedAt: null });
    expect(await requireAuth()).toEqual({ error: null, userId: "u1" });
  });

  describe("after a password reset", () => {
    const resetAt = new Date("2026-12-10T12:00:00.000Z");
    beforeEach(() => findUnique.mockResolvedValue({ id: "u1", passwordChangedAt: resetAt }));

    it("rejects a login made before the reset", async () => {
      auth.mockResolvedValue({ user: { id: "u1" }, signedInAt: resetAt.getTime() - 1 });
      const result = await requireAuth();
      expect(result.userId).toBeNull();
      expect(result.error?.status).toBe(401);
      expect(await result.error?.json()).toEqual({ error: "Unauthorized (Session Stale)" });
      expect(expired(result.error)).toEqual(["authjs.session-token"]);
    });

    it("rejects a login from before sign-in times were recorded", async () => {
      auth.mockResolvedValue({ user: { id: "u1" } });
      expect((await requireAuth()).error?.status).toBe(401);
    });

    it("accepts a login made after the reset", async () => {
      auth.mockResolvedValue({ user: { id: "u1" }, signedInAt: resetAt.getTime() + 1 });
      expect(await requireAuth()).toEqual({ error: null, userId: "u1" });
    });
  });
});
