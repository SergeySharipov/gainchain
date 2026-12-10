import { describe, expect, it } from "vitest";
import { normalizeEmail } from "./normalize-email";

describe("normalizeEmail", () => {
  it("lowercases and trims", () => {
    expect(normalizeEmail("  Sam@Example.COM ")).toBe("sam@example.com");
  });

  it("leaves a normalized email unchanged", () => {
    expect(normalizeEmail("sam@example.com")).toBe("sam@example.com");
  });
});
