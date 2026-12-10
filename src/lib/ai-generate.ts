import {
  GoogleGenerativeAI,
  type GenerationConfig,
} from "@google/generative-ai";
import { NextResponse } from "next/server";
import { AI_MODEL_FALLBACK_CHAIN } from "@/constants";

type GeminiError = {
  status?: number;
  errorDetails?: { "@type": string; retryDelay?: string; reason?: string }[];
};

type Ok<T> = { ok: true; data: T };
type Err = { ok: false; response: NextResponse };
type Result<T> = Ok<T> | Err;

function err(response: NextResponse): Err {
  return { ok: false, response };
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
 * Runs `prompt` against each model in the fallback chain, returning the first
 * success. Any error other than 429 (quota) is treated as "try the next model"
 * — this covers 503 (unavailable), 404/400 (retired or invalid model id), and
 * transient 500s. A 429 bails immediately with a retry hint for the client.
 * `system`, when given, goes as the system instruction rather than in the prompt.
 */
async function runWithFallback<T>(
  apiKey: string,
  prompt: string,
  generationConfig: GenerationConfig,
  parse: (raw: string) => Result<T>,
  system?: string,
): Promise<Result<T>> {
  const genAI = new GoogleGenerativeAI(apiKey);
  let lastErr: unknown;

  for (const modelId of AI_MODEL_FALLBACK_CHAIN) {
    try {
      const model = genAI.getGenerativeModel({ model: modelId });
      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig,
        ...(system ? { systemInstruction: system } : {}),
      });
      return parse(result.response.text());
    } catch (e: unknown) {
      const geminiErr = e as GeminiError;
      if (geminiErr?.status === 429) {
        return err(quotaResponse(geminiErr));
      }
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
        return err(
          NextResponse.json(
            { error: "AI is not set up correctly: the Gemini API key was rejected. Check GEMINI_API_KEY." },
            { status: 503 },
          ),
        );
      }
      console.warn(
        `[ai] ${modelId} failed (status ${geminiErr?.status ?? "?"}), trying next model`,
      );
      lastErr = e;
    }
  }

  console.error("[ai] all models unavailable:", lastErr);
  return err(
    NextResponse.json({ error: "all_models_unavailable" }, { status: 503 }),
  );
}

/** Generate text with model fallback + quota handling. Returns raw text. */
export function generateTextWithFallback(
  apiKey: string,
  prompt: string,
  maxOutputTokens = 1024,
  system?: string,
): Promise<Result<string>> {
  return runWithFallback(
    apiKey,
    prompt,
    { maxOutputTokens },
    (raw) => ({ ok: true, data: raw }),
    system,
  );
}

const FAILED_TO_GENERATE = "Failed to generate. Please try again.";

/** The response for a reply that parsed as JSON but isn't shaped as asked. */
export function malformedReply(reply: unknown): NextResponse {
  console.error("[ai] unexpected JSON shape:", JSON.stringify(reply)?.slice(0, 200));
  return NextResponse.json({ error: FAILED_TO_GENERATE }, { status: 500 });
}

/** Generate and parse a JSON response with model fallback. */
export function generateJsonWithFallback<T>(
  apiKey: string,
  prompt: string,
  maxOutputTokens = 8192,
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
        return err(
          NextResponse.json(
            { error: FAILED_TO_GENERATE },
            { status: 500 },
          ),
        );
      }
    },
  );
}
