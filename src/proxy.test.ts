import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, proxy } from "@/proxy";
import { AUTH_COOKIES } from "@/constants";

function visit(path: string, signedIn = false) {
  const headers = signedIn ? { cookie: `${AUTH_COOKIES.SESSION_TOKEN}=token` } : undefined;
  const location = proxy(new NextRequest(`http://localhost${path}`, { headers })).headers.get(
    "location",
  );
  if (!location) return null;
  const url = new URL(location);
  return url.pathname + url.search;
}

describe("proxy", () => {
  it("shows the landing page to signed-out visitors", () => {
    expect(visit("/")).toBeNull();
  });

  it("sends signed-in users from / and the auth pages to their workout", () => {
    expect(visit("/", true)).toBe("/workout");
    expect(visit("/sign-in", true)).toBe("/workout");
  });

  it("still asks signed-out visitors to sign in for app pages", () => {
    expect(visit("/goals")).toBe("/sign-in?callbackUrl=%2Fgoals");
    expect(visit("/workout?date=2026-12-01")).toBe("/sign-in?callbackUrl=%2Fworkout%3Fdate%3D2026-12-01");
    expect(visit("/sign-up")).toBeNull();
    expect(visit("/goals", true)).toBeNull();
  });

  it("shows the terms and privacy pages to everyone", () => {
    for (const path of ["/terms", "/privacy"]) {
      expect(visit(path)).toBeNull();
      expect(visit(path, true)).toBeNull();
    }
  });

  it("skips the link preview image and home-screen icon", () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    expect(matcher.test("/opengraph-image.png")).toBe(false);
    expect(matcher.test("/apple-touch-icon.png")).toBe(false);
    expect(matcher.test("/")).toBe(true);
    expect(matcher.test("/goals")).toBe(true);
  });
});
