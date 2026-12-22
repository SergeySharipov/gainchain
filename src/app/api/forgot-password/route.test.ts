import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { jsonRequest } from "../../../../test/route-helpers";

const m = vi.hoisted(() => ({
  findUnique: vi.fn(),
  deleteMany: vi.fn(),
  create: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  rateLimit: vi.fn(),
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit, clientIp: () => "1.2.3.4" }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: m.findUnique },
    passwordResetToken: { deleteMany: m.deleteMany, create: m.create },
  },
}));
vi.mock("@/lib/email", () => ({ sendPasswordResetEmail: m.sendPasswordResetEmail }));

import { hashResetToken } from "@/lib/reset-token";
import { POST } from "./route";

const post = (body: unknown) => POST(jsonRequest(body));
const respond = async (body: unknown) => {
  const res = await post(body);
  return { status: res.status, body: await res.json() };
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.findUnique.mockResolvedValue({ id: "u1", email: "sam@example.com" });
  m.sendPasswordResetEmail.mockResolvedValue(undefined);
  m.rateLimit.mockResolvedValue(null);
});

describe("POST /api/forgot-password", () => {
  it.each([[{}], [{ email: "   " }], [{ email: ["sam@example.com"] }]])(
    "requires an email string: %j",
    async (body) => {
      expect(await respond(body)).toEqual({ status: 400, body: { error: "Email is required." } });
      expect(m.findUnique).not.toHaveBeenCalled();
    },
  );

  it("answers malformed JSON with 400", async () => {
    expect((await post("{not json")).status).toBe(400);
    expect(m.findUnique).not.toHaveBeenCalled();
  });

  it("finds the account whatever case and spacing the email is typed with", async () => {
    await respond({ email: "  Sam@Example.com " });
    expect(m.findUnique).toHaveBeenCalledWith({ where: { email: "sam@example.com" } });
    expect(m.sendPasswordResetEmail.mock.calls[0][0]).toBe("sam@example.com");
  });

  it("replaces the user's old tokens with a fresh one and emails the link", async () => {
    expect(await respond({ email: "sam@example.com" })).toEqual({ status: 200, body: { success: true } });

    expect(m.deleteMany).toHaveBeenCalledWith({ where: { userId: "u1" } });
    const { data } = m.create.mock.calls[0][0];
    expect(data.userId).toBe("u1");
    expect(data.token).toMatch(/^[0-9a-f]{64}$/);
    expect(data.expires.getTime()).toBeGreaterThan(Date.now());

    const [to, url] = m.sendPasswordResetEmail.mock.calls[0];
    expect(to).toBe("sam@example.com");
    // The link carries the token; the database only ever sees its hash.
    const token = new URL(url).searchParams.get("token")!;
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(data.token).not.toBe(token);
    expect(data.token).toBe(hashResetToken(token));
  });

  it.each(["FORGOT_PASSWORD_IP", "FORGOT_PASSWORD_EMAIL"])(
    "past the %s limit, sends nothing and keeps the last link working",
    async (over) => {
      m.rateLimit.mockImplementation(async (name: string) =>
        name === over ? NextResponse.json({ error: "Too many" }, { status: 429 }) : null,
      );
      expect((await respond({ email: "Sam@example.com" })).status).toBe(429);
      expect(m.findUnique).not.toHaveBeenCalled();
      expect(m.deleteMany).not.toHaveBeenCalled();
      expect(m.sendPasswordResetEmail).not.toHaveBeenCalled();
    },
  );

  it("counts one email's requests together however it is typed", async () => {
    await respond({ email: " Sam@Example.com" });
    expect(m.rateLimit).toHaveBeenCalledWith("FORGOT_PASSWORD_EMAIL", "sam@example.com");
  });

  it("answers an unknown email with success and sends nothing", async () => {
    m.findUnique.mockResolvedValue(null);
    expect(await respond({ email: "nobody@example.com" })).toEqual({ status: 200, body: { success: true } });
    expect(m.create).not.toHaveBeenCalled();
    expect(m.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it("answers a failed send exactly like an unknown email, so it can't reveal accounts", async () => {
    m.findUnique.mockResolvedValue(null);
    const unknown = await respond({ email: "nobody@example.com" });

    m.findUnique.mockResolvedValue({ id: "u1", email: "sam@example.com" });
    m.sendPasswordResetEmail.mockRejectedValue(new Error("Maileroo error 401: invalid api key"));
    const failedSend = await respond({ email: "sam@example.com" });

    expect(failedSend).toEqual(unknown);
    expect(console.error).toHaveBeenCalledWith(
      "[forgot-password] failed to send reset email",
      expect.any(Error),
    );
  });

  it("returns a generic error without internal details when something else fails", async () => {
    m.findUnique.mockRejectedValue(new Error("connect ECONNREFUSED db.internal:5432"));
    const res = await respond({ email: "sam@example.com" });
    expect(res).toEqual({ status: 500, body: { error: "Something went wrong." } });
    expect(console.error).toHaveBeenCalled();
  });
});
