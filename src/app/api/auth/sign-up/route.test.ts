import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUnique, create, rateLimit } = vi.hoisted(() => ({ findUnique: vi.fn(), create: vi.fn(), rateLimit: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit, clientIp: () => "1.2.3.4" }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique, create } } }));

import { POST } from "./route";

const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/auth/sign-up", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

const valid = { name: "Sam", email: "Sam@Example.com", password: "correct horse", acceptedTerms: true };

beforeEach(() => {
  findUnique.mockResolvedValue(null);
  create.mockResolvedValue({});
  rateLimit.mockResolvedValue(null);
});

describe("POST /api/auth/sign-up validation", () => {
  it.each([
    ["missing email", { password: "longenough" }, "Email and password are required."],
    ["missing password", { email: "a@b.co" }, "Email and password are required."],
    ["malformed email", { email: "nope", password: "longenough" }, "Please provide a valid email address."],
    ["non-string email", { email: 5, password: "longenough" }, "Please provide a valid email address."],
    ["email over 255 chars", { email: `${"a".repeat(251)}@b.co`, password: "longenough" }, "Email must be 255 characters or fewer."],
    ["short password", { email: "a@b.co", password: "short" }, "Password must be at least 8 characters."],
    ["password over 128 chars", { email: "a@b.co", password: "x".repeat(129) }, "Password must be 128 characters or fewer."],
    ["name over 100 chars", { email: "a@b.co", password: "longenough", name: "n".repeat(101) }, "Name must be 100 characters or fewer."],
    ["unconfirmed age and terms", { email: "a@b.co", password: "longenough" }, "Please confirm that you are 18 or older and agree to the terms."],
  ])("rejects %s with 400", async (_label, body, message) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: message });
    expect(create).not.toHaveBeenCalled();
  });

  it("accepts boundary lengths (8 and 128 char passwords)", async () => {
    expect((await post({ email: "a@b.co", password: "12345678", acceptedTerms: true })).status).toBe(200);
    expect((await post({ email: "a@b.co", password: "x".repeat(128), acceptedTerms: true })).status).toBe(200);
  });
});

describe("POST /api/auth/sign-up", () => {
  it("creates the user with a normalized email and a hashed password", async () => {
    const res = await post(valid);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });

    expect(findUnique).toHaveBeenCalledWith({ where: { email: "sam@example.com" } });
    const { data } = create.mock.calls[0][0];
    expect(data.email).toBe("sam@example.com");
    expect(data.name).toBe("Sam");
    expect(data.password).not.toBe(valid.password);
    expect(data.password).toMatch(/^\$2[aby]\$12\$/);
  });

  it("stores a missing name as null", async () => {
    await post({ email: "a@b.co", password: "longenough", acceptedTerms: true });
    expect(create.mock.calls[0][0].data.name).toBeNull();
  });

  it("creates nothing and doesn't say whether the email is taken when over the limit", async () => {
    rateLimit.mockResolvedValue(NextResponse.json({ error: "Too many" }, { status: 429 }));
    expect((await post(valid)).status).toBe(429);
    expect(findUnique).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it("returns 409 when the email is already registered", async () => {
    findUnique.mockResolvedValue({ id: "u1" });
    const res = await post(valid);
    expect(res.status).toBe(409);
    expect(create).not.toHaveBeenCalled();
  });

  it("returns 400 for malformed JSON", async () => {
    expect((await post("{not json")).status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  it("returns 500 for a DB failure", async () => {
    create.mockRejectedValue(new Error("db down"));
    expect((await post(valid)).status).toBe(500);
  });
});
