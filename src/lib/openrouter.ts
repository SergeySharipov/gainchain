import { OPENROUTER } from "@/constants";
import { reportError } from "@/lib/report-error";

type ChatReply = {
  choices?: { message?: { content?: string | null }; finish_reason?: string }[];
  error?: { message?: string };
};

/**
 * Generate text with the OpenRouter model, or null when it gives no complete
 * answer for any reason (no credit left, overloaded, too slow, cut off), so
 * the caller can turn to Gemini. Only providers that neither store nor train
 * on what they are sent are allowed: the prompt holds the user's own data.
 */
export async function generateWithOpenRouter(
  apiKey: string,
  prompt: string,
  system: string,
): Promise<string | null> {
  try {
    const res = await fetch(OPENROUTER.URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(OPENROUTER.TIMEOUT_MS),
      body: JSON.stringify({
        model: OPENROUTER.MODEL,
        max_tokens: OPENROUTER.MAX_TOKENS,
        reasoning: { effort: "low" },
        provider: { data_collection: "deny", zdr: true, max_price: OPENROUTER.MAX_PRICE },
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
      }),
    });
    const reply = (await res.json()) as ChatReply;
    const choice = reply.choices?.[0];
    const text = choice?.message?.content?.trim();
    if (res.ok && text && choice?.finish_reason === "stop") return text;
    // Never the reply itself: it is written from the user's own data.
    throw new Error(
      `OpenRouter gave no usable answer: ${res.status} ${reply.error?.message ?? choice?.finish_reason ?? "empty"}`,
    );
  } catch (err) {
    console.warn("[ai] OpenRouter failed, turning to Gemini:", err instanceof Error ? err.message : err);
    reportError(err, "openrouter");
    return null;
  }
}
