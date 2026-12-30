import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ fetch: vi.fn(), reportError: vi.fn() }));
vi.mock("@/lib/report-error", () => ({ reportError: m.reportError }));

import { generateWithOpenRouter } from "./openrouter";

const reply = (content: string | null, finish_reason = "stop", status = 200) =>
  m.fetch.mockResolvedValue(Response.json({ choices: [{ message: { content }, finish_reason }] }, { status }));

beforeEach(() => {
  vi.stubGlobal("fetch", m.fetch);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllGlobals());

describe("generateWithOpenRouter", () => {
  it("returns the answer, allowing only providers that keep no data", async () => {
    reply(" **Summary** ");
    expect(await generateWithOpenRouter("key", "facts", "rules")).toBe("**Summary**");
    const body = JSON.parse(m.fetch.mock.calls[0][1].body);
    expect(body.provider).toMatchObject({ data_collection: "deny", zdr: true });
    expect(body.messages.map((x: { content: string }) => x.content)).toEqual(["rules", "facts"]);
  });

  it("returns null for an empty or cut-off answer", async () => {
    reply("");
    expect(await generateWithOpenRouter("key", "facts", "rules")).toBeNull();
    reply("**Summary** You are", "length");
    expect(await generateWithOpenRouter("key", "facts", "rules")).toBeNull();
  });

  it("returns null and reports it when the key is out of credit or the request fails", async () => {
    m.fetch.mockResolvedValue(Response.json({ error: { message: "Key limit exceeded" } }, { status: 403 }));
    expect(await generateWithOpenRouter("key", "facts", "rules")).toBeNull();
    m.fetch.mockRejectedValue(new Error("timeout"));
    expect(await generateWithOpenRouter("key", "facts", "rules")).toBeNull();
    expect(m.reportError).toHaveBeenCalledTimes(2);
  });
});
