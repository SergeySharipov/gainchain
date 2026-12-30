import {
  GoogleGenerativeAI,
  type GenerationConfig,
} from "@google/generative-ai";
import { NextResponse } from "next/server";
import { AI_MODEL_FALLBACK_CHAIN, AI_THINKING_MODELS, AI_TIMEOUTS_MS } from "@/constants";
import { reportError } from "@/lib/report-error";

type GeminiError = {
  status?: number;
  errorDetails?: { "@type": string; retryDelay?: string; reason?: string }[];
};

type Ok<T> = { ok: true; data: T };
/** `refund`: no model answered, so the request shouldn't count toward the user's limit. */
type Err = { ok: false; response: NextResponse; refund: boolean };
type Result<T> = Ok<T> | Err;

function err(response: NextResponse, refund: boolean): Err {
  return { ok: false, response, refund };
}

function quotaResponse(geminiErr: GeminiError): NextResponse {
  const retryDetail = geminiErr.errorDetails?.find((d) =>
    d["@type"]?.includes("RetryInfo"),
  );
  const retrySeconds = parseInt(retryDetail?.retryDelay ?? "60") || 60;
  return NextResponse.json(
    { error: "quota_exceeded", retrySeconds },
    { status: 429 },
  );
}

/**
 * A thinking model's settings: room for its thinking on top of the answer's
 * limit, at a low level. The SDK has no type for `thinkingConfig` but sends it as given.
 */
function configFor(modelId: string, generationConfig: GenerationConfig): GenerationConfig {
  const thinking = AI_THINKING_MODELS[modelId];
  if (!thinking) return generationConfig;
  return {
    ...generationConfig,
    maxOutputTokens: (generationConfig.maxOutputTokens ?? 0) + thinking.extraTokens,
    thinkingConfig: { thinkingLevel: "low" },
  } as GenerationConfig;
}

/**
 * Runs `prompt` against each model in `models`, returning the first success.
 * Any failure is treated as "try the next model": 503 (unavailable), 404/400
 * (retired or invalid model id), transient 500s, no answer in time, and 429
 * too, since each model has its own quota. Only when every model is out of quota does the client get
 * the 429 with a retry hint. `system`, when given, goes as the system
 * instruction rather than in the prompt.
 */
async function runWithFallback<T>(
  apiKey: string,
  prompt: string,
  generationConfig: GenerationConfig,
  parse: (raw: string) => Result<T>,
  system?: string,
  models: readonly string[] = AI_MODEL_FALLBACK_CHAIN,
  timeLimitMs: number = AI_TIMEOUTS_MS.TOTAL,
): Promise<Result<T>> {
  const genAI = new GoogleGenerativeAI(apiKey);
  let lastErr: unknown;
  let allQuota = true;
  // A model that replies has done the work, even if the reply is blocked or
  // unusable. Refunding those would let a prompt built to fail run for free.
  let answered = false;
  const deadline = Date.now() + timeLimitMs;

  for (const modelId of models) {
    const timeLeft = deadline - Date.now();
    if (timeLeft < AI_TIMEOUTS_MS.MIN_ATTEMPT) break;
    const modelLimit = AI_THINKING_MODELS[modelId]
      ? AI_TIMEOUTS_MS.THINKING_MODEL
      : AI_TIMEOUTS_MS.MODEL;
    try {
      const model = genAI.getGenerativeModel({ model: modelId });
      const result = await model.generateContent(
        {
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: configFor(modelId, generationConfig),
          ...(system ? { systemInstruction: system } : {}),
        },
        { timeout: Math.min(modelLimit, timeLeft) },
      );
      answered = true;
      return parse(result.response.text());
    } catch (e: unknown) {
      const geminiErr = e as GeminiError;
      if (geminiErr?.status === 429) {
        console.warn(`[ai] ${modelId} is out of quota, trying next model`);
        lastErr = e;
        continue;
      }
      allQuota = false;
      // A bad/missing key fails identically on every model: stop and say so
      // instead of reporting it as "overloaded".
      const keyInvalid = geminiErr?.errorDetails?.some(
        (d) => d.reason === "API_KEY_INVALID",
      );
      if (
        keyInvalid ||
        geminiErr?.status === 401 ||
        geminiErr?.status === 403
      ) {
        console.error("[ai] API key rejected:", e);
        reportError(e, "ai");
        return err(
          NextResponse.json(
            { error: "AI is not set up correctly: the Gemini API key was rejected. Check GEMINI_API_KEY." },
            { status: 503 },
          ),
          !answered,
        );
      }
      console.warn(
        `[ai] ${modelId} failed (${geminiErr?.status ?? (e instanceof Error ? e.message : "?")}), trying next model`,
      );
      lastErr = e;
    }
  }

  if (allQuota) return err(quotaResponse(lastErr as GeminiError), true);
  console.error("[ai] all models unavailable:", lastErr);
  reportError(lastErr, "ai");
  return err(
    NextResponse.json({ error: "all_models_unavailable" }, { status: 503 }),
    !answered,
  );
}

/**
 * Generate text with model fallback + quota handling. Returns raw text.
 * `models` is the chain to try, the Lite models by default; `timeLimitMs` is
 * for a caller that has already spent part of the time.
 */
export function generateTextWithFallback(
  apiKey: string,
  prompt: string,
  maxOutputTokens = 1024,
  system?: string,
  models?: readonly string[],
  timeLimitMs?: number,
): Promise<Result<string>> {
  return runWithFallback(
    apiKey,
    prompt,
    { maxOutputTokens },
    (raw) => ({ ok: true, data: raw }),
    system,
    models,
    timeLimitMs,
  );
}

const FAILED_TO_GENERATE = "Failed to generate. Please try again.";

/** The response for a reply that parsed as JSON but isn't shaped as asked. */
export function malformedReply(reply: unknown): NextResponse {
  console.error("[ai] unexpected JSON shape:", JSON.stringify(reply)?.slice(0, 200));
  // Without the reply: it is written from the user's own data.
  reportError(new Error("AI reply has an unexpected shape"), "ai");
  return NextResponse.json({ error: FAILED_TO_GENERATE }, { status: 500 });
}

/** Generate and parse a JSON response with model fallback; `system` and `models` as for text. */
export function generateJsonWithFallback<T>(
  apiKey: string,
  prompt: string,
  maxOutputTokens = 8192,
  system?: string,
  models?: readonly string[],
): Promise<Result<T>> {
  return runWithFallback<T>(
    apiKey,
    prompt,
    { maxOutputTokens, responseMimeType: "application/json" },
    (raw) => {
      try {
        return { ok: true, data: JSON.parse(raw) as T };
      } catch (e) {
        console.error("[ai] JSON parse error:", e, raw.slice(0, 200));
        reportError(new Error("AI reply is not valid JSON"), "ai");
        return err(
          NextResponse.json(
            { error: FAILED_TO_GENERATE },
            { status: 500 },
          ),
          false,
        );
      }
    },
    system,
    models,
  );
}
