import { NextResponse } from "next/server";
import { AI_MODELS, AI_TIMEOUTS_MS, OPENROUTER } from "@/constants";
import { reportError } from "@/lib/report-error";

type Ok<T> = { ok: true; data: T };
/** `refund`: no model answered, so the request shouldn't count toward the user's limit. */
type Err = { ok: false; response: NextResponse; refund: boolean };
type Result<T> = Ok<T> | Err;

type ChatReply = {
  choices?: { message?: { content?: string | null }; finish_reason?: string }[];
  error?: { message?: string };
};

const FAILED_TO_GENERATE = "Failed to generate. Please try again.";
const DEFAULT_RETRY_SECONDS = 60;

function err(error: Record<string, unknown>, status: number, refund: boolean): Err {
  return { ok: false, response: NextResponse.json(error, { status }), refund };
}

/** One request to one model through OpenRouter. */
function ask(
  apiKey: string,
  model: string,
  { prompt, system, maxOutputTokens, json }: AiRequest,
  timeoutMs: number,
): Promise<Response> {
  return fetch(OPENROUTER.URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model,
      max_tokens: maxOutputTokens + OPENROUTER.THINKING_TOKENS,
      reasoning: { effort: "low" },
      // Only providers that neither store nor train on what they are sent: the
      // prompt holds the user's own data.
      provider: { data_collection: "deny", zdr: true, max_price: OPENROUTER.MAX_PRICE },
      ...(json ? { response_format: { type: "json_object" } } : {}),
      messages: [
        ...(system ? [{ role: "system", content: system }] : []),
        { role: "user", content: prompt },
      ],
    }),
  });
}

type AiRequest = { prompt: string; system?: string; maxOutputTokens: number; json: boolean };

/**
 * Asks each of AI_MODELS in turn, returning the first usable answer. An
 * overloaded, slow or out-of-quota model, and a reply that is empty, cut off
 * or not what `parse` takes, all mean "try the next one". A refused key or no
 * credit left fails the same on every model, so that stops at once. Only when
 * every model is rate-limited does the client get the 429 with a retry hint.
 */
async function runWithFallback<T>(
  apiKey: string,
  request: AiRequest,
  parse: (text: string) => T,
): Promise<Result<T>> {
  let lastErr: unknown;
  let retrySeconds: number | null = null;
  let allQuota = true;
  // A model that replies has done the work, even if the reply is unusable.
  // Refunding those would let a prompt built to fail run for free.
  let answered = false;
  const deadline = Date.now() + AI_TIMEOUTS_MS.TOTAL;

  for (const model of AI_MODELS) {
    const timeLeft = deadline - Date.now();
    if (timeLeft < AI_TIMEOUTS_MS.MIN_ATTEMPT) break;
    try {
      const res = await ask(apiKey, model, request, Math.min(AI_TIMEOUTS_MS.MODEL, timeLeft));
      if (res.status === 429) {
        console.warn(`[ai] ${model} is rate-limited, trying next model`);
        lastErr = new Error(`${model} is rate-limited`);
        retrySeconds ??= parseInt(res.headers.get("Retry-After") ?? "") || null;
        continue;
      }
      allQuota = false;
      const reply = (await res.json()) as ChatReply;
      if (res.status === 401 || res.status === 402 || res.status === 403) {
        const reason = new Error(`OpenRouter refused the request: ${res.status} ${reply.error?.message ?? ""}`);
        console.error("[ai]", reason.message);
        reportError(reason, "ai");
        return err({ error: "AI is unavailable right now. Please try again later." }, 503, !answered);
      }
      const choice = reply.choices?.[0];
      if (!res.ok || !choice) throw new Error(`${res.status} ${reply.error?.message ?? "no answer"}`);

      const text = choice.message?.content?.trim();
      // Nothing written and an error at the end: the provider broke off, the user got no answer.
      if (text || choice.finish_reason !== "error") answered = true;
      // Never the reply itself in an error: it is written from the user's own data.
      if (!text || choice.finish_reason !== "stop") {
        throw new Error(`unusable reply (${choice.finish_reason ?? "no finish reason"})`);
      }
      return { ok: true, data: parse(text) };
    } catch (e: unknown) {
      allQuota = false;
      const reason = e instanceof SyntaxError ? "reply is not valid JSON" : e instanceof Error ? e.message : "?";
      console.warn(`[ai] ${model} failed (${reason}), trying next model`);
      lastErr = new Error(`${model}: ${reason}`);
    }
  }

  if (allQuota) {
    return err({ error: "quota_exceeded", retrySeconds: retrySeconds ?? DEFAULT_RETRY_SECONDS }, 429, true);
  }
  console.error("[ai] all models failed:", lastErr);
  reportError(lastErr, "ai");
  return err({ error: "all_models_unavailable" }, 503, !answered);
}

/** Generate text; `system`, when given, holds the instructions and `prompt` the facts. */
export function generateTextWithFallback(
  apiKey: string,
  prompt: string,
  maxOutputTokens = 1024,
  system?: string,
): Promise<Result<string>> {
  return runWithFallback(apiKey, { prompt, system, maxOutputTokens, json: false }, (text) => text);
}

/** The response for a reply that parsed as JSON but isn't shaped as asked. */
export function malformedReply(reply: unknown): NextResponse {
  console.error("[ai] unexpected JSON shape:", JSON.stringify(reply)?.slice(0, 200));
  // Without the reply: it is written from the user's own data.
  reportError(new Error("AI reply has an unexpected shape"), "ai");
  return NextResponse.json({ error: FAILED_TO_GENERATE }, { status: 500 });
}

/** Generate and parse a JSON response; `system` as for text. */
export function generateJsonWithFallback<T>(
  apiKey: string,
  prompt: string,
  maxOutputTokens = 4096,
  system?: string,
): Promise<Result<T>> {
  return runWithFallback<T>(apiKey, { prompt, system, maxOutputTokens, json: true }, (text) =>
    // Some models wrap JSON in a code fence however they are asked.
    JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")) as T,
  );
}
