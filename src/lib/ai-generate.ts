import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";
import { AI_MODEL_FALLBACK_CHAIN } from "@/constants";

type GeminiError = {
  status?: number;
  errorDetails?: { "@type": string; retryDelay?: string }[];
};

type Ok<T> = { ok: true; data: T };
type Err = { ok: false; response: NextResponse };
type Result<T> = Ok<T> | Err;

function err(response: NextResponse): Err {
  return { ok: false, response };
}

// Strip unit suffixes from JSON numbers (e.g. `40 lbs` → `40`) and extract
// the outermost JSON object in case the model adds preamble/postamble text.
function extractJson(text: string): string {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  const json = start >= 0 && end > start ? text.slice(start, end + 1) : text;
  return json.replace(/:\s*(\d+(?:\.\d+)?)\s*(?:lbs?|kg|s|sec|seconds?)\b/gi, ": $1");
}

/** Generate text with model fallback + quota/503 handling. Returns raw text. */
export async function generateTextWithFallback(
  apiKey: string,
  prompt: string,
  maxOutputTokens = 1024,
): Promise<Result<string>> {
  const genAI = new GoogleGenerativeAI(apiKey);
  let lastErr: unknown;

  for (const modelId of AI_MODEL_FALLBACK_CHAIN) {
    try {
      const model = genAI.getGenerativeModel({ model: modelId });
      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens },
      });
      return { ok: true, data: result.response.text() };
    } catch (e: unknown) {
      const geminiErr = e as GeminiError;
      if (geminiErr?.status === 429) {
        const retryDetail = geminiErr.errorDetails?.find((d) =>
          d["@type"]?.includes("RetryInfo"),
        );
        const retrySeconds = parseInt(retryDetail?.retryDelay ?? "60") || 60;
        return err(
          NextResponse.json(
            { error: "quota_exceeded", retrySeconds },
            { status: 429 },
          ),
        );
      }
      if (geminiErr?.status === 503) {
        console.warn(`[ai] ${modelId} unavailable, trying next model`);
        lastErr = e;
        continue;
      }
      console.error("[ai] generation error:", e);
      return err(
        NextResponse.json(
          { error: "Failed to generate. Please try again." },
          { status: 500 },
        ),
      );
    }
  }

  console.error("[ai] all models unavailable:", lastErr);
  return err(
    NextResponse.json({ error: "all_models_unavailable" }, { status: 503 }),
  );
}

/** Generate and parse a JSON response with model fallback. */
export async function generateJsonWithFallback<T>(
  apiKey: string,
  prompt: string,
  maxOutputTokens = 2048,
): Promise<Result<T>> {
  const genAI = new GoogleGenerativeAI(apiKey);
  let lastErr: unknown;

  for (const modelId of AI_MODEL_FALLBACK_CHAIN) {
    try {
      const model = genAI.getGenerativeModel({ model: modelId });
      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens,
          responseMimeType: "application/json",
        },
      });
      const raw = result.response.text();
      const text = extractJson(raw);
      try {
        return { ok: true, data: JSON.parse(text) as T };
      } catch (e) {
        console.error("[ai] JSON parse error:", e, text.slice(0, 200));
        return err(
          NextResponse.json(
            { error: "Failed to generate. Please try again." },
            { status: 500 },
          ),
        );
      }
    } catch (e: unknown) {
      const geminiErr = e as GeminiError;
      if (geminiErr?.status === 429) {
        const retryDetail = geminiErr.errorDetails?.find((d) =>
          d["@type"]?.includes("RetryInfo"),
        );
        const retrySeconds = parseInt(retryDetail?.retryDelay ?? "60") || 60;
        return err(
          NextResponse.json(
            { error: "quota_exceeded", retrySeconds },
            { status: 429 },
          ),
        );
      }
      if (geminiErr?.status === 503) {
        console.warn(`[ai] ${modelId} unavailable, trying next model`);
        lastErr = e;
        continue;
      }
      console.error("[ai] generation error:", e);
      return err(
        NextResponse.json(
          { error: "Failed to generate. Please try again." },
          { status: 500 },
        ),
      );
    }
  }

  console.error("[ai] all models unavailable:", lastErr);
  return err(
    NextResponse.json({ error: "all_models_unavailable" }, { status: 503 }),
  );
}
