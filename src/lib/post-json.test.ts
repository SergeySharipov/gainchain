import { afterEach, describe, expect, it, vi } from "vitest";
import { NO_CONNECTION, postJson } from "./post-json";

const answer = (respond: () => Promise<Response>) => vi.stubGlobal("fetch", vi.fn(respond));

afterEach(() => vi.unstubAllGlobals());

describe("postJson", () => {
  it("resolves with null when it worked", async () => {
    answer(async () => Response.json({ success: true }));
    expect(await postJson("/api/x", {})).toBeNull();
  });

  it("gives the server's reason", async () => {
    answer(async () => Response.json({ error: "Email is required." }, { status: 400 }));
    expect(await postJson("/api/x", {})).toBe("Email is required.");
  });

  it("gives a message instead of rejecting when the connection drops", async () => {
    answer(() => Promise.reject(new TypeError("Failed to fetch")));
    expect(await postJson("/api/x", {})).toBe(NO_CONNECTION);
  });

  it("copes with an error page that isn't JSON", async () => {
    answer(async () => new Response("<html>", { status: 502 }));
    expect(await postJson("/api/x", {})).toBe("Something went wrong.");
  });
});
