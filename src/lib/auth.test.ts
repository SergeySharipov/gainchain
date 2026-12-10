import { beforeEach, describe, expect, it, vi } from "vitest";

// Capture the NextAuth config so the credentials check can be called directly.
const m = vi.hoisted(() => ({
  config: undefined as undefined | { providers: { authorize?: (c: unknown) => Promise<unknown> }[] },
  findUnique: vi.fn(),
  compare: vi.fn(),
}));
vi.mock("next-auth", () => ({
  default: (config: typeof m.config) => {
    m.config = config;
    return { handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() };
  },
}));
vi.mock("next-auth/providers/credentials", () => ({ default: (options: unknown) => options }));
vi.mock("next-auth/providers/google", () => ({ default: () => ({ id: "google" }) }));
vi.mock("@auth/prisma-adapter", () => ({ PrismaAdapter: () => ({}) }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: m.findUnique } } }));
vi.mock("bcryptjs", () => ({ default: { compare: m.compare } }));

await import("./auth");
const authorize = (credentials: unknown) =>
  m.config!.providers.find((p) => p.authorize)!.authorize!(credentials);

const user = { id: "u1", email: "sam@example.com", name: "Sam", image: null, password: "hash" };

beforeEach(() => {
  m.findUnique.mockResolvedValue(user);
  m.compare.mockResolvedValue(true);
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
  });
});
