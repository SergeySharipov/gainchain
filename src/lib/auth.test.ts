import { beforeEach, describe, expect, it, vi } from "vitest";

// Capture the NextAuth config so the credentials check can be called directly.
const m = vi.hoisted(() => ({
  config: undefined as
    | undefined
    | {
        providers: { authorize?: (c: unknown, req: Request) => Promise<unknown> }[];
        callbacks: {
          signIn: (args: {
            account: { provider: string; providerAccountId: string };
            profile?: { email: string };
          }) => Promise<boolean | string>;
          jwt: (args: { token: Record<string, unknown>; user?: { id: string } }) => Record<string, unknown>;
          session: (args: {
            session: { user: { id?: string }; signedInAt?: number };
            token: Record<string, unknown>;
          }) => { user: { id?: string }; signedInAt?: number };
        };
      },
  findUnique: vi.fn(),
  findAccount: vi.fn(),
  cookie: vi.fn(),
  compare: vi.fn(),
  rateLimit: vi.fn(),
  refundRateLimit: vi.fn(),
}));
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: m.rateLimit,
  refundRateLimit: m.refundRateLimit,
  clientIp: () => "1.2.3.4",
}));
vi.mock("next-auth", () => ({
  CredentialsSignin: class extends Error {},
  default: (config: typeof m.config) => {
    m.config = config;
    return { handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() };
  },
}));
vi.mock("next-auth/providers/credentials", () => ({ default: (options: unknown) => options }));
vi.mock("next-auth/providers/google", () => ({ default: () => ({ id: "google" }) }));
vi.mock("@auth/prisma-adapter", () => ({ PrismaAdapter: () => ({}) }));
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: m.findUnique }, account: { findUnique: m.findAccount } },
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: m.cookie }) }));
vi.mock("bcryptjs", () => ({ default: { compare: m.compare } }));

await import("./auth");
const authorize = (credentials: unknown) =>
  m.config!.providers.find((p) => p.authorize)!.authorize!(credentials, new Request("http://localhost"));

const user = { id: "u1", email: "sam@example.com", name: "Sam", image: null, password: "hash" };

beforeEach(() => {
  m.findUnique.mockResolvedValue(user);
  m.compare.mockResolvedValue(true);
  m.rateLimit.mockResolvedValue(null);
});

describe("credentials sign-in", () => {
  it("finds the account whatever case and spacing the email is typed with", async () => {
    expect(await authorize({ email: "  Sam@Example.com ", password: "pw" })).toEqual({
      id: "u1",
      email: "sam@example.com",
      name: "Sam",
      image: null,
    });
    expect(m.findUnique).toHaveBeenCalledWith({ where: { email: "sam@example.com" } });
  });

  it.each([
    ["no email", { password: "pw" }],
    ["a non-string email", { email: ["sam@example.com"], password: "pw" }],
    ["no password", { email: "sam@example.com" }],
  ])("rejects %s without a lookup", async (_label, credentials) => {
    expect(await authorize(credentials)).toBeNull();
    expect(m.findUnique).not.toHaveBeenCalled();
  });

  it("rejects an unknown email, a Google-only account and a wrong password", async () => {
    m.findUnique.mockResolvedValueOnce(null);
    expect(await authorize({ email: "x@example.com", password: "pw" })).toBeNull();

    m.findUnique.mockResolvedValueOnce({ ...user, password: null });
    expect(await authorize({ email: "sam@example.com", password: "pw" })).toBeNull();

    m.compare.mockResolvedValueOnce(false);
    expect(await authorize({ email: "sam@example.com", password: "wrong" })).toBeNull();
    // Each of them stays counted as a wrong password.
    expect(m.refundRateLimit).not.toHaveBeenCalled();
  });

  it("counts per IP, and per email and IP however the email is typed", async () => {
    await authorize({ email: " Sam@Example.com", password: "pw" });
    expect(m.rateLimit.mock.calls).toEqual([
      ["SIGN_IN_IP", "1.2.3.4"],
      ["SIGN_IN", "sam@example.com:1.2.3.4"],
    ]);
  });

  it("doesn't count a correct password", async () => {
    await authorize({ email: "sam@example.com", password: "pw" });
    expect(m.refundRateLimit.mock.calls).toEqual(m.rateLimit.mock.calls);
  });

  it.each(["SIGN_IN_IP", "SIGN_IN"])("past the %s limit, refuses without checking the password", async (over) => {
    m.rateLimit.mockImplementation(async (name: string) => (name === over ? {} : null));
    await expect(authorize({ email: "sam@example.com", password: "pw" })).rejects.toMatchObject({
      code: "rate_limited",
    });
    expect(m.findUnique).not.toHaveBeenCalled();
    expect(m.compare).not.toHaveBeenCalled();
  });
});

describe("Google sign-in", () => {
  const google = () =>
    m.config!.callbacks.signIn({
      account: { provider: "google", providerAccountId: "g1" },
      profile: { email: "new@example.com" },
    });

  beforeEach(() => {
    m.findUnique.mockResolvedValue(null);
    m.findAccount.mockResolvedValue(null);
    m.cookie.mockReturnValue(undefined);
  });

  it("sends someone new to sign-up when they haven't ticked the terms box", async () => {
    expect(await google()).toBe("/sign-up?from=google");
  });

  it("creates the account once they have", async () => {
    m.cookie.mockImplementation((name: string) =>
      name === "gym_accepted_terms" ? { value: "1" } : undefined,
    );
    expect(await google()).toBe(true);
  });

  it("lets an existing Google user straight in", async () => {
    m.findAccount.mockResolvedValue({ userId: "u1" });
    expect(await google()).toBe(true);
  });

  it("leaves an email that signed up with a password to Auth.js", async () => {
    m.findUnique.mockResolvedValue({ id: "u1" });
    expect(await google()).toBe(true);
  });
});

describe("session token", () => {
  const { jwt, session } = m.config!.callbacks;

  it("records the user id and sign-in time when the user signs in", () => {
    const before = Date.now();
    const token = jwt({ token: {}, user: { id: "u1" } });
    expect(token.id).toBe("u1");
    expect(token.signedInAt).toBeGreaterThanOrEqual(before);
  });

  it("keeps the original sign-in time on later requests", () => {
    expect(jwt({ token: { id: "u1", signedInAt: 123 } })).toEqual({ id: "u1", signedInAt: 123 });
  });

  it("passes the user id and sign-in time to the session", () => {
    expect(session({ session: { user: {} }, token: { id: "u1", signedInAt: 123 } })).toEqual({
      user: { id: "u1" },
      signedInAt: 123,
    });
  });

  it("leaves the sign-in time out for a token from before it was recorded", () => {
    expect(session({ session: { user: {} }, token: { id: "u1" } })).toEqual({ user: { id: "u1" } });
  });
});
