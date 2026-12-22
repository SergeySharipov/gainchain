import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { jsonRequest } from "../../../../test/route-helpers";

const m = vi.hoisted(() => ({
  findUnique: vi.fn(),
  deleteToken: vi.fn(),
  updateUser: vi.fn(),
  deleteTokens: vi.fn(),
  transaction: vi.fn(),
  rateLimit: vi.fn(),
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit, clientIp: () => "1.2.3.4" }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    passwordResetToken: { findUnique: m.findUnique, delete: m.deleteToken, deleteMany: m.deleteTokens },
    user: { update: m.updateUser },
    $transaction: m.transaction,
  },
}));
vi.mock("bcryptjs", () => ({ default: { hash: async () => "new-hash" } }));

import { hashResetToken } from "@/lib/reset-token";
import { POST } from "./route";

const post = (body: unknown) => POST(jsonRequest(body));

beforeEach(() => {
  m.findUnique.mockResolvedValue({ token: "t", userId: "u1", expires: new Date(Date.now() + 60_000) });
  m.updateUser.mockImplementation((args) => args);
  m.deleteTokens.mockImplementation((args) => args);
  m.transaction.mockResolvedValue([]);
  m.rateLimit.mockResolvedValue(null);
});

describe("POST /api/reset-password", () => {
  it("sets the new password and records when it changed, so older logins stop working", async () => {
    const before = Date.now();
    const res = await post({ token: "t", password: "new-password" });

    expect(await res.json()).toEqual({ success: true });
    const { where, data } = m.updateUser.mock.calls[0][0];
    expect(where).toEqual({ id: "u1" });
    expect(data.password).toBe("new-hash");
    expect(data.passwordChangedAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(m.deleteTokens).toHaveBeenCalledWith({ where: { userId: "u1" } });
    expect(m.transaction).toHaveBeenCalledTimes(1);
  });

  it("looks the token up by its hash", async () => {
    await post({ token: "t", password: "new-password" });
    expect(m.findUnique).toHaveBeenCalledWith({ where: { token: hashResetToken("t") } });
  });

  it("stops before looking up the token when over the limit", async () => {
    m.rateLimit.mockResolvedValue(NextResponse.json({ error: "Too many" }, { status: 429 }));
    expect((await post({ token: "t", password: "new-password" })).status).toBe(429);
    expect(m.findUnique).not.toHaveBeenCalled();
  });

  it("refuses an expired link and changes nothing", async () => {
    m.findUnique.mockResolvedValue({ token: "t", userId: "u1", expires: new Date(Date.now() - 1) });
    m.deleteToken.mockResolvedValue({});
    const res = await post({ token: "t", password: "new-password" });
    expect(res.status).toBe(400);
    expect(m.updateUser).not.toHaveBeenCalled();
  });

  it.each([
    [{ password: "new-password" }, "Reset token is missing."],
    [{ token: "t" }, "Password must be at least 8 characters."],
    [{ token: "t", password: "short" }, "Password must be at least 8 characters."],
    [{ token: "t", password: "x".repeat(129) }, "Password must be 128 characters or fewer."],
    ["{not json", "Request body must be JSON"],
  ])("rejects %j without touching the account", async (body, error) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error });
    expect(m.updateUser).not.toHaveBeenCalled();
  });
});
