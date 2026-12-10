import { beforeEach, describe, expect, it, vi } from "vitest";
import { AI_MODEL_FALLBACK_CHAIN } from "@/constants";

const { generateContent, getGenerativeModel } = vi.hoisted(() => {
  const generateContent = vi.fn();
  return {
    generateContent,
    getGenerativeModel: vi.fn(() => ({ generateContent })),
  };
});

vi.mock("@google/generative-ai", () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel = getGenerativeModel;
  },
}));

import { generateJsonWithFallback, generateTextWithFallback } from "./ai-generate";

const reply = (text: string) => ({ response: { text: () => text } });

async function failure(promise: Promise<{ ok: boolean }>) {
  const result = await promise;
  if (result.ok) throw new Error("expected a failure result");
  const { response } = result as unknown as { response: Response };
  return { status: response.status, body: await response.json() };
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("generateTextWithFallback", () => {
  it("returns the first model's text", async () => {
    generateContent.mockResolvedValueOnce(reply("hello"));
    expect(await generateTextWithFallback("key", "prompt")).toEqual({ ok: true, data: "hello" });
    expect(getGenerativeModel).toHaveBeenCalledTimes(1);
    expect(getGenerativeModel).toHaveBeenCalledWith({ model: AI_MODEL_FALLBACK_CHAIN[0] });
  });

  it("sends the prompt and token limit", async () => {
    generateContent.mockResolvedValueOnce(reply("x"));
    await generateTextWithFallback("key", "my prompt", 256);
    expect(generateContent).toHaveBeenCalledWith({
      contents: [{ role: "user", parts: [{ text: "my prompt" }] }],
      generationConfig: { maxOutputTokens: 256 },
    });
  });

  it("sends a system instruction apart from the prompt when given one", async () => {
    generateContent.mockResolvedValueOnce(reply("x"));
    await generateTextWithFallback("key", "facts", 256, "be a coach");
    expect(generateContent).toHaveBeenCalledWith({
      contents: [{ role: "user", parts: [{ text: "facts" }] }],
      generationConfig: { maxOutputTokens: 256 },
      systemInstruction: "be a coach",
    });
  });

  it("falls through to the next model on a non-quota error", async () => {
    generateContent.mockRejectedValueOnce({ status: 503 }).mockResolvedValueOnce(reply("second"));
    expect(await generateTextWithFallback("key", "p")).toEqual({ ok: true, data: "second" });
    expect(getGenerativeModel).toHaveBeenNthCalledWith(2, { model: AI_MODEL_FALLBACK_CHAIN[1] });
  });

  it("reports all_models_unavailable after trying every model", async () => {
    generateContent.mockRejectedValue({ status: 503 });
    const { status, body } = await failure(generateTextWithFallback("key", "p"));
    expect(status).toBe(503);
    expect(body).toEqual({ error: "all_models_unavailable" });
    expect(generateContent).toHaveBeenCalledTimes(AI_MODEL_FALLBACK_CHAIN.length);
  });

  describe("quota (429)", () => {
    it("stops immediately and passes on the retry delay", async () => {
      generateContent.mockRejectedValue({
        status: 429,
        errorDetails: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "17s" }],
      });
      const { status, body } = await failure(generateTextWithFallback("key", "p"));
      expect(status).toBe(429);
      expect(body).toEqual({ error: "quota_exceeded", retrySeconds: 17 });
      expect(generateContent).toHaveBeenCalledTimes(1);
    });

    it("defaults to 60 seconds without retry info", async () => {
      generateContent.mockRejectedValue({ status: 429 });
      const { body } = await failure(generateTextWithFallback("key", "p"));
      expect(body.retrySeconds).toBe(60);
    });
  });

  describe("rejected API key", () => {
    it.each([
      ["API_KEY_INVALID detail", { status: 400, errorDetails: [{ "@type": "x", reason: "API_KEY_INVALID" }] }],
      ["401", { status: 401 }],
      ["403", { status: 403 }],
    ])("stops on %s instead of reporting overload", async (_label, error) => {
      generateContent.mockRejectedValue(error);
      const { status, body } = await failure(generateTextWithFallback("key", "p"));
      expect(status).toBe(503);
      expect(body.error).toMatch(/API key was rejected/);
      expect(generateContent).toHaveBeenCalledTimes(1);
    });
  });
});

describe("generateJsonWithFallback", () => {
  it("parses a JSON reply and asks for a JSON mime type", async () => {
    generateContent.mockResolvedValueOnce(reply('{"a":1}'));
    expect(await generateJsonWithFallback<{ a: number }>("key", "p")).toEqual({
      ok: true,
      data: { a: 1 },
    });
    expect(generateContent).toHaveBeenCalledWith(
      expect.objectContaining({
        generationConfig: { maxOutputTokens: 8192, responseMimeType: "application/json" },
      }),
    );
  });

  it("returns a 500 for an unparseable reply without trying other models", async () => {
    generateContent.mockResolvedValue(reply("not json"));
    const { status, body } = await failure(generateJsonWithFallback("key", "p"));
    expect(status).toBe(500);
    expect(body.error).toMatch(/Failed to generate/);
    expect(generateContent).toHaveBeenCalledTimes(1);
  });
});
