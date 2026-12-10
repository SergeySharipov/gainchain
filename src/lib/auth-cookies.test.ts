import { describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const requestCookies = vi.hoisted(() => ({ value: [] as { name: string }[] }));
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => requestCookies.value }) }));

import { clearAuthCookies } from "./auth-cookies";

const setCookies = async (names: string[]) => {
  requestCookies.value = names.map((name) => ({ name }));
  const response = await clearAuthCookies(NextResponse.json({}, { status: 401 }));
  return response.headers.getSetCookie();
};

describe("clearAuthCookies", () => {
  it("expires every Auth.js cookie the request carried, and nothing else", async () => {
    const headers = await setCookies([
      "authjs.session-token",
      "authjs.session-token.0", // a token large enough to be split into chunks
      "authjs.csrf-token",
      "next-auth.session-token",
      "theme",
    ]);
    expect(headers.map((c) => c.split("=")[0])).toEqual([
      "authjs.session-token",
      "authjs.session-token.0",
      "authjs.csrf-token",
      "next-auth.session-token",
    ]);
    for (const header of headers) {
      expect(header).toMatch(/Path=\//);
      expect(header).toMatch(/Expires=Thu, 01 Jan 1970/);
    }
  });

  it("marks __Secure- and __Host- cookies Secure, or browsers would ignore the expiry", async () => {
    const headers = await setCookies([
      "__Secure-authjs.session-token",
      "__Host-authjs.csrf-token",
      "authjs.callback-url",
    ]);
    expect(headers[0]).toMatch(/; Secure/);
    expect(headers[1]).toMatch(/; Secure/);
    expect(headers[2]).not.toMatch(/; Secure/);
  });

  it("sets nothing when the request had no auth cookies", async () => {
    expect(await setCookies(["theme"])).toEqual([]);
  });
});
