import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sendPasswordResetEmail } from "./email";

const URL = "https://x.app/reset-password?token=secret";
const log = vi.spyOn(console, "log");

beforeEach(() => {
  log.mockImplementation(() => {});
  vi.stubEnv("MAILEROO_API_KEY", "");
});
afterEach(() => vi.unstubAllEnvs());

it("logs the link in development when there is no email key", async () => {
  vi.stubEnv("NODE_ENV", "development");
  await sendPasswordResetEmail("a@b.co", URL);
  expect(log).toHaveBeenCalledWith(expect.stringContaining(URL));
});

it("fails in production instead, without logging the link", async () => {
  vi.stubEnv("NODE_ENV", "production");
  await expect(sendPasswordResetEmail("a@b.co", URL)).rejects.toThrow("MAILEROO_API_KEY is not set");
  expect(log).not.toHaveBeenCalled();
});
