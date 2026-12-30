import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AI_MODELS, AI_TIMEOUTS_MS } from "@/constants";

const m = vi.hoisted(() => ({ fetch: vi.fn(), reportError: vi.fn() }));
vi.mock("@/lib/report-error", () => ({ reportError: m.reportError }));

import { generateJsonWithFallback, generateTextWithFallback } from "./ai-generate";

const reply = (content: string, finish_reason = "stop") =>
  Response.json({ choices: [{ message: { content }, finish_reason }] });
const refusal = (status: number, headers?: Record<string, string>) =>
  Response.json({ error: { message: "no" } }, { status, headers });
const sent = (call = 0) => JSON.parse(m.fetch.mock.calls[call][1].body);

async function failure(promise: Promise<{ ok: boolean }>) {
  const result = await promise;
  if (result.ok) throw new Error("expected a failure result");
  const { response, refund } = result as unknown as { response: Response; refund: boolean };
  return { status: response.status, body: await response.json(), refund };
}

beforeEach(() => {
  m.fetch.mockReset();
  vi.stubGlobal("fetch", m.fetch);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllGlobals());

describe("generateTextWithFallback", () => {
  it("returns the first model's text", async () => {
    m.fetch.mockResolvedValueOnce(reply(" hello "));
    expect(await generateTextWithFallback("key", "facts", 256, "be a coach")).toEqual({ ok: true, data: "hello" });
    expect(m.fetch).toHaveBeenCalledTimes(1);
    expect(sent()).toMatchObject({
      model: AI_MODELS[0],
      messages: [
        { role: "system", content: "be a coach" },
        { role: "user", content: "facts" },
      ],
    });
    expect(sent().max_tokens).toBeGreaterThan(256);
  });

  it("allows only providers that keep no data, on every model", async () => {
    m.fetch.mockImplementation(async () => refusal(503));
    await generateTextWithFallback("key", "p");
    expect(m.fetch).toHaveBeenCalledTimes(AI_MODELS.length);
    AI_MODELS.forEach((_, i) => expect(sent(i).provider).toMatchObject({ data_collection: "deny", zdr: true }));
  });

  it.each([
    ["overloaded", () => refusal(503)],
    ["rate-limited", () => refusal(429)],
    ["empty", () => reply("")],
    ["cut off", () => reply("**Summary** You", "length")],
  ])("turns to the next model when the first is %s", async (_label, first) => {
    m.fetch.mockResolvedValueOnce(first()).mockResolvedValueOnce(reply("second"));
    expect(await generateTextWithFallback("key", "p")).toEqual({ ok: true, data: "second" });
    expect(sent(1).model).toBe(AI_MODELS[1]);
  });

  it("reports unavailable, with a refund, when no model answers", async () => {
    m.fetch.mockRejectedValue(new Error("timeout"));
    expect(await failure(generateTextWithFallback("key", "p"))).toEqual({
      status: 503,
      body: { error: "all_models_unavailable" },
      refund: true,
    });
    expect(m.reportError).toHaveBeenCalledTimes(1);
  });

  it("gives no refund once a model replied, even if the reply was unusable", async () => {
    m.fetch.mockResolvedValueOnce(reply("cut", "length")).mockResolvedValueOnce(refusal(503));
    expect(await failure(generateTextWithFallback("key", "p"))).toMatchObject({ status: 503, refund: false });
  });

  it("passes on the retry delay only when every model is rate-limited", async () => {
    m.fetch.mockImplementation(async () => refusal(429, { "Retry-After": "17" }));
    expect(await failure(generateTextWithFallback("key", "p"))).toEqual({
      status: 429,
      body: { error: "quota_exceeded", retrySeconds: 17 },
      refund: true,
    });
    m.fetch.mockReset().mockResolvedValueOnce(refusal(429)).mockResolvedValueOnce(refusal(503));
    expect(await failure(generateTextWithFallback("key", "p"))).toMatchObject({ status: 503 });
  });

  it.each([401, 402, 403])("stops at once on %i, a refused key or no credit left", async (status) => {
    m.fetch.mockResolvedValue(refusal(status));
    const result = await failure(generateTextWithFallback("key", "p"));
    expect(result).toMatchObject({ status: 503, refund: true });
    expect(result.body.error).toMatch(/unavailable right now/);
    expect(m.fetch).toHaveBeenCalledTimes(1);
    expect(m.reportError).toHaveBeenCalledTimes(1);
  });

  it("leaves every model its turn within the total", () => {
    expect(AI_TIMEOUTS_MS.MODEL * (AI_MODELS.length - 1) + AI_TIMEOUTS_MS.MIN_ATTEMPT).toBeLessThan(AI_TIMEOUTS_MS.TOTAL);
  });
});

describe("generateJsonWithFallback", () => {
  it("asks for JSON and parses it, in a code fence or not", async () => {
    m.fetch.mockResolvedValueOnce(reply('{"a":1}')).mockResolvedValueOnce(reply('```json\n{"a":2}\n```'));
    expect(await generateJsonWithFallback("key", "p")).toEqual({ ok: true, data: { a: 1 } });
    expect(sent().response_format).toEqual({ type: "json_object" });
    expect(await generateJsonWithFallback("key", "p")).toEqual({ ok: true, data: { a: 2 } });
  });

  it("turns to the next model for a reply that isn't JSON, and never logs the reply", async () => {
    m.fetch.mockResolvedValueOnce(reply("private words")).mockResolvedValueOnce(reply('{"a":1}'));
    expect(await generateJsonWithFallback("key", "p")).toEqual({ ok: true, data: { a: 1 } });
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain("private");
  });
});
