import { expect, it } from "vitest";
import { stripQuery } from "./strip-query";

it("drops the query string and the hash", () => {
  expect(stripQuery("https://x.app/reset-password?token=abc")).toBe("https://x.app/reset-password");
  expect(stripQuery("https://x.app/reset-password#token=abc?d")).toBe("https://x.app/reset-password");
  expect(stripQuery("https://x.app/workout")).toBe("https://x.app/workout");
});
