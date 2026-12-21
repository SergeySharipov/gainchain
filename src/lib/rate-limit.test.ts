import { beforeEach, describe, expect, it, vi } from "vitest";
import { RATE_LIMITS } from "@/constants";

const m = vi.hoisted(() => ({ queryRaw: vi.fn(), deleteMany: vi.fn(), updateMany: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { $queryRaw: m.queryRaw, rateLimit: { deleteMany: m.deleteMany, updateMany: m.updateMany } },
}));

import { clientIp, rateLimit, refundRateLimit } from "./rate-limit";

const counted = (count: number, retryAfter = 60) => m.queryRaw.mockResolvedValue([{ count, retryAfter }]);
const keySent = () => m.queryRaw.mock.lastCall![1] as string;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("rateLimit", () => {
  it("allows up to the limit and refuses the next one", async () => {
    counted(RATE_LIMITS.AI.max);
    expect(await rateLimit("AI", "u1")).toBeNull();

    counted(RATE_LIMITS.AI.max + 1, 7300);
    const res = (await rateLimit("AI", "u1"))!;
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("7300");
    expect(await res.json()).toEqual({
      error: "You've used your 20 AI requests for the day. Try again in about 3 hours.",
    });
  });

  it.each([
    [20, "about 1 minute."],
    [90, "about 2 minutes."],
    [3600, "about 1 hour."],
  ])("says how long %i seconds is", async (seconds, text) => {
    counted(99, seconds);
    expect((await (await rateLimit("SIGN_UP", "ip"))!.json()).error).toContain(text);
  });

  it("keeps each action and client apart, and stores neither in the clear", async () => {
    counted(2);
    const keys = [];
    for (const [name, id] of [["SIGN_UP", "1.2.3.4"], ["SIGN_UP", "1.2.3.5"], ["RESET_PASSWORD", "1.2.3.4"]] as const) {
      await rateLimit(name, id);
      keys.push(keySent());
    }
    expect(new Set(keys).size).toBe(3);
    for (const key of keys) expect(key).toMatch(/^[0-9a-f]{64}$/);
  });

  it("clears finished windows only when a new one starts", async () => {
    counted(2);
    await rateLimit("AI", "u1");
    expect(m.deleteMany).not.toHaveBeenCalled();
    counted(1);
    await rateLimit("AI", "u1");
    expect(m.deleteMany).toHaveBeenCalledTimes(1);
  });

  it("lets the request through when the count can't be read", async () => {
    m.queryRaw.mockRejectedValue(new Error("db down"));
    expect(await rateLimit("AI", "u1")).toBeNull();
    expect(console.error).toHaveBeenCalled();
  });

  it("refunds the same key it counted", async () => {
    counted(2);
    await rateLimit("AI", "u1");
    await refundRateLimit("AI", "u1");
    expect(m.updateMany.mock.calls[0][0].where.key).toBe(keySent());
  });
});

describe("clientIp", () => {
  const ip = (headers: Record<string, string>) => clientIp(new Request("http://localhost", { headers }));
  it.each([
    [{ "x-real-ip": "1.2.3.4", "x-forwarded-for": "9.9.9.9" }, "1.2.3.4"],
    [{ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }, "1.2.3.4"],
    [{}, "unknown"],
    [{ "x-real-ip": "::ffff:1.2.3.4" }, "::ffff:1.2.3.4"],
    [{ "x-real-ip": "2001:db8:1:2:aaaa:bbbb:cccc:dddd" }, "2001:db8:1:2"],
    [{ "x-real-ip": "2001:db8::1" }, "2001:db8:0:0"],
  ])("reads %j as %s", (headers, expected) => {
    expect(ip(headers as Record<string, string>)).toBe(expected);
  });
});
