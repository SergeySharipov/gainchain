import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";
import { AI_COACH } from "@/constants";

const MODEL_FALLBACK_CHAIN = [
  AI_COACH.MODEL,
  "gemini-3.1-flash-preview",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
].filter((m, i, a) => a.indexOf(m) === i);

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

/** Generate text with model fallback + quota/503 handling. Returns raw text. */
export async function generateTextWithFallback(
  apiKey: string,
  prompt: string,
  maxOutputTokens = 1024,
): Promise<Result<string>> {
  const genAI = new GoogleGenerativeAI(apiKey);
  let lastErr: unknown;

  for (const modelId of MODEL_FALLBACK_CHAIN) {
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
          NextResponse.json({ error: "quota_exceeded", retrySeconds }, { status: 429 }),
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
  return err(NextResponse.json({ error: "all_models_unavailable" }, { status: 503 }));
}

/** Generate and parse a JSON response with model fallback. */
export async function generateJsonWithFallback<T>(
  apiKey: string,
  prompt: string,
  maxOutputTokens = 2048,
): Promise<Result<T>> {
  const textResult = await generateTextWithFallback(apiKey, prompt, maxOutputTokens);
  if (!textResult.ok) return textResult;

  const match = textResult.data.match(/\{[\s\S]*\}/);
  if (!match) {
    console.error("[ai] no JSON in response:", textResult.data.slice(0, 200));
    return err(
      NextResponse.json(
        { error: "Failed to generate. Please try again." },
        { status: 500 },
      ),
    );
  }

  try {
    return { ok: true, data: JSON.parse(match[0]) as T };
  } catch (e) {
    console.error("[ai] JSON parse error:", e);
    return err(
      NextResponse.json(
        { error: "Failed to generate. Please try again." },
        { status: 500 },
      ),
    );
  }
}
