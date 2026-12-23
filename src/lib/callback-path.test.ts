import { describe, expect, it } from "vitest";
import { callbackPath } from "./callback-path";

describe("callbackPath", () => {
  it("returns to the page the visitor asked for", () => {
    expect(callbackPath("/goals")).toBe("/goals");
    expect(callbackPath("/workout?date=2026-12-01")).toBe("/workout?date=2026-12-01");
  });

  it.each([
    [null],
    [""],
    ["goals"],
    ["https://evil.com"],
    ["//evil.com"],
    ["/\\evil.com"],
    ["/\t/evil.com"],
    ["/.//evil.com"],
    ["javascript:alert(1)"],
    ["//"],
    ["/api/auth/signout"],
  ])("goes to the workout screen for %j", (value) => {
    expect(callbackPath(value)).toBe("/workout");
  });
});
