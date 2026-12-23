import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AI_COACH_MODEL_CHAIN, AI_MODEL_FALLBACK_CHAIN, AI_TIMEOUTS_MS } from "@/constants";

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
    }, expect.anything());
  });

  it("sends a system instruction apart from the prompt when given one", async () => {
    generateContent.mockResolvedValueOnce(reply("x"));
    await generateTextWithFallback("key", "facts", 256, "be a coach");
    expect(generateContent).toHaveBeenCalledWith({
      contents: [{ role: "user", parts: [{ text: "facts" }] }],
      generationConfig: { maxOutputTokens: 256 },
      systemInstruction: "be a coach",
    }, expect.anything());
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

  it("tries the chain it is given", async () => {
    generateContent.mockResolvedValueOnce(reply("x"));
    await generateTextWithFallback("key", "p", 256, undefined, AI_COACH_MODEL_CHAIN);
    expect(getGenerativeModel).toHaveBeenCalledWith({ model: "gemini-3.8-flash" });
  });

  it("gives a thinking model room to think on top of the answer, at a low level", async () => {
    generateContent.mockRejectedValueOnce({ status: 503 }).mockResolvedValueOnce(reply("x"));
    await generateTextWithFallback("key", "p", 1024, undefined, AI_COACH_MODEL_CHAIN);
    expect(generateContent.mock.calls[0][0].generationConfig).toEqual({
      maxOutputTokens: 1024 + 3072,
      thinkingConfig: { thinkingLevel: "low" },
    });
    // The Lite model after it gets the plain limit.
    expect(generateContent.mock.calls[1][0].generationConfig).toEqual({ maxOutputTokens: 1024 });
  });

  describe("a model that doesn't answer", () => {
    const timeouts = () => generateContent.mock.calls.map((call) => call[1].timeout);
    /** Hangs until the limit it was given, as the SDK does. */
    const hang = (_request: unknown, { timeout }: { timeout: number }) =>
      new Promise((_, reject) => setTimeout(() => reject(new Error("Request aborted")), timeout));

    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("gives way to the next model, with longer for one that thinks", async () => {
      generateContent.mockImplementationOnce(hang).mockResolvedValueOnce(reply("second"));
      const result = generateTextWithFallback("key", "p", 1024, undefined, AI_COACH_MODEL_CHAIN);
      await vi.runAllTimersAsync();
      expect(await result).toEqual({ ok: true, data: "second" });
      expect(timeouts()).toEqual([AI_TIMEOUTS_MS.THINKING_MODEL, AI_TIMEOUTS_MS.MODEL]);
    });

    it("gives up within the total when every model hangs, and refunds the request", async () => {
      generateContent.mockImplementation(hang);
      const startedAt = Date.now();
      const result = generateTextWithFallback("key", "p", 1024, undefined, AI_COACH_MODEL_CHAIN);
      await vi.runAllTimersAsync();
      expect(await result).toMatchObject({ ok: false, refund: true });
      expect(Date.now() - startedAt).toBeLessThanOrEqual(AI_TIMEOUTS_MS.TOTAL);
      generateContent.mockReset();
    });
  });

  describe("quota (429)", () => {
    it("moves on to the next model, since each has its own quota", async () => {
      generateContent.mockRejectedValueOnce({ status: 429 }).mockResolvedValueOnce(reply("second"));
      expect(await generateTextWithFallback("key", "p")).toEqual({ ok: true, data: "second" });
    });

    it("passes on the retry delay once every model is out of quota", async () => {
      generateContent.mockRejectedValue({
        status: 429,
        errorDetails: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "17s" }],
      });
      const { status, body } = await failure(generateTextWithFallback("key", "p"));
      expect(status).toBe(429);
      expect(body).toEqual({ error: "quota_exceeded", retrySeconds: 17 });
      expect(generateContent).toHaveBeenCalledTimes(AI_MODEL_FALLBACK_CHAIN.length);
    });

    it("reports unavailable when only some models are out of quota", async () => {
      generateContent.mockRejectedValueOnce({ status: 429 }).mockRejectedValue({ status: 503 });
      const { status, body } = await failure(generateTextWithFallback("key", "p"));
      expect(status).toBe(503);
      expect(body).toEqual({ error: "all_models_unavailable" });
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

describe("refund", () => {
  const blocked = {
    response: {
      text: () => {
        throw new Error("Text not available. Response was blocked due to SAFETY");
      },
    },
  };

  it("is due when no model answered", async () => {
    generateContent.mockRejectedValue({ status: 429 });
    expect(await generateTextWithFallback("key", "p")).toMatchObject({ ok: false, refund: true });
    generateContent.mockRejectedValue({ status: 503 });
    expect(await generateTextWithFallback("key", "p")).toMatchObject({ ok: false, refund: true });
  });

  it("is not due for a cut-off reply", async () => {
    generateContent.mockResolvedValue(reply('{"exercises":[{"exer'));
    expect(await generateJsonWithFallback("key", "p")).toMatchObject({ ok: false, refund: false });
  });

  it("is not due once a reply was blocked, even if the other models are down", async () => {
    generateContent.mockResolvedValueOnce(blocked).mockRejectedValue({ status: 503 });
    expect(await generateTextWithFallback("key", "p")).toMatchObject({ ok: false, refund: false });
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
      expect.anything(),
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
