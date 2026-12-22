import { describe, expect, it } from "vitest";
import { scrubBreadcrumb, scrubEvent, scrubText } from "./sentry-options";

describe("scrubText", () => {
  it.each([
    ["https://app.test/reset-password?token=abc123", "https://app.test/reset-password"],
    ["/reset-password?token=abc123", "/reset-password"],
    ["GET https://app.test/a#secret failed", "GET https://app.test/a failed"],
    ["Maileroo error 400: sam.b+x@example.com is blocked", "Maileroo error 400: [email] is blocked"],
    ["Key (email)=(sam@example.com) already exists", "Key (email)=([email]) already exists"],
    [`Unexpected token 'I', "I weigh 80 kg" is not valid JSON`, "Unexpected token 'I', […] is not valid JSON"],
    ["Cannot read properties of undefined (reading 'sets')", "Cannot read properties of undefined (reading 'sets')"],
  ])("%s", (text, expected) => {
    expect(scrubText(text)).toBe(expected);
  });

  it("keeps the reason of a rejected Prisma query, not its values", () => {
    const text = [
      "",
      "Invalid `prisma.bodyMeasurement.create()` invocation:",
      "",
      "{",
      "  data: {",
      "    value: 82.5,",
      "    unit: 5",
      "          ~",
      "  }",
      "}",
      "",
      "Argument `unit`: Invalid value provided. Expected String, provided Int.",
    ].join("\n");
    expect(scrubText(text)).toBe(
      "Invalid `prisma.bodyMeasurement.create()` invocation: Argument `unit`: Invalid value provided. Expected String, provided Int.",
    );
  });
});

describe("scrubEvent", () => {
  it("cleans the message, every linked error and the page address", () => {
    const event = scrubEvent({
      type: undefined,
      message: "failed for sam@example.com",
      exception: { values: [{ value: "outer sam@example.com" }, { value: "inner sam@example.com" }] },
      request: { url: "https://app.test/reset-password?token=abc" },
    });
    expect(JSON.stringify(event)).not.toMatch(/sam@|token/);
  });
});

it("tags an event with the error's code, which Prisma's message can lack", () => {
  const originalException = Object.assign(new Error("\nInvalid `prisma.user.findUnique()` invocation:\n\n\n"), {
    code: "ECONNREFUSED",
  });
  const event = scrubEvent(
    { type: undefined, tags: { area: "auth" }, exception: { values: [{ value: originalException.message }] } },
    { originalException },
  );
  expect(event.tags).toEqual({ area: "auth", code: "ECONNREFUSED" });
  expect(event.exception?.values?.[0].value).toBe("Invalid `prisma.user.findUnique()` invocation");
});

describe("scrubBreadcrumb", () => {
  it("drops clicks and console output", () => {
    expect(scrubBreadcrumb({ category: "ui.click", message: "button[aria-label='82.5 kg']" })).toBeNull();
    expect(scrubBreadcrumb({ category: "console", message: "anything" })).toBeNull();
  });

  it("keeps page changes and requests, without their query", () => {
    expect(
      scrubBreadcrumb({ category: "navigation", data: { from: "/reset-password?token=abc", to: "/sign-in" } }),
    ).toEqual({ category: "navigation", data: { from: "/reset-password", to: "/sign-in" } });
  });
});
