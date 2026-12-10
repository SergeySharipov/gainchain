import { beforeEach, describe, expect, it, vi } from "vitest";

const { auth, findUnique } = vi.hoisted(() => ({
  auth: vi.fn(),
  findUnique: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth }));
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
  });

  it("rejects with 401 and skips the DB when signed out", async () => {
    auth.mockResolvedValue(null);
    const result = await requireAuth();
    expect(result.userId).toBeNull();
    expect(result.error?.status).toBe(401);
    expect(await result.error?.json()).toEqual({ error: "Unauthorized" });
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("rejects a stale session whose user no longer exists", async () => {
    auth.mockResolvedValue({ user: { id: "ghost" } });
    findUnique.mockResolvedValue(null);
    const result = await requireAuth();
    expect(result.userId).toBeNull();
    expect(result.error?.status).toBe(401);
    expect(await result.error?.json()).toEqual({ error: "Unauthorized (Session Stale)" });
    expect(findUnique).toHaveBeenCalledWith({ where: { id: "ghost" }, select: { id: true } });
  });

  it("returns the user id for a valid session", async () => {
    auth.mockResolvedValue({ user: { id: "u1" } });
    findUnique.mockResolvedValue({ id: "u1" });
    expect(await requireAuth()).toEqual({ error: null, userId: "u1" });
  });
});
