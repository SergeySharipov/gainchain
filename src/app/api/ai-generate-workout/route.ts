import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth-utils";
import { prisma } from "@/lib/prisma";
import { generateJsonWithFallback, malformedReply } from "@/lib/ai-generate";
import { sanitizeGeneratedPlan } from "@/lib/generated-workout";
import { rateLimit, refundRateLimit } from "@/lib/rate-limit";
import { parseBody } from "@/lib/request-body";

// Longer than AI_TIMEOUTS_MS.TOTAL, so a slow model can fall back to the next.
export const maxDuration = 60;

const PROMPT_REQUIRED = "Prompt is required";

const generateSchema = z.object({
  // Cut to length rather than refused, so a long pasted table still works.
  prompt: z
    .string(PROMPT_REQUIRED)
    .transform((text) => text.slice(0, 500).replace(/[<>]/g, ""))
    .refine((text) => text.trim() !== "", PROMPT_REQUIRED),
});

export async function POST(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "AI generation is not configured" },
      { status: 503 },
    );
  }

  const { data, error: invalid } = await parseBody(req, generateSchema, { nameField: false });
  if (invalid) return invalid;
  const { prompt } = data;

  const limited = await rateLimit("AI", userId);
  if (limited) return limited;

  const exercises = await prisma.exercise.findMany({
    select: { id: true, name: true, muscleGroup: true, isTimeBased: true },
    orderBy: { name: "asc" },
  });

  const exerciseList = exercises
    .map((e) => `${e.id} | ${e.name} | ${e.muscleGroup}`)
    .join("\n");

  const systemPrompt = `You are a gym workout planner. Output ONLY a raw JSON object — no markdown, no code fences, no explanation, no thinking. Start your response with { and end with }.

Available exercises (format: id | name | muscleGroup):
${exerciseList}

Rules:
- Match each exercise in the user's input to the closest exercise from the list by name (use the exact id)
- If the user provides a table or CSV of sets, parse every set exactly as given — do not add or remove sets
- Skip sets marked with "—" or empty
- Copy weights exactly as the user wrote them, never converting, and set "unit" to the unit they used for that exercise: "kg" or "lb"; "lb" when they name none
- BW (bodyweight) sets → weight: 0
- For time-based sets (e.g. "1 min") → weight: 0, reps: duration in seconds (e.g. 60)
- If the user provides no data, pick 3-5 exercises and suggest realistic sets and weights in lb
- Use compact JSON with no extra whitespace

Output format (exactly this structure):
{"exercises":[{"exerciseId":"id","name":"name","muscleGroup":"GROUP","unit":"lb","sets":[{"weight":60,"reps":10}]}]}`;

  const result = await generateJsonWithFallback<unknown>(
    apiKey,
    `${systemPrompt}\n\nUser request: ${prompt}`,
  );

  if (!result.ok) {
    if (result.refund) await refundRateLimit("AI", userId);
    return result.response;
  }

  const plan = sanitizeGeneratedPlan(result.data, exercises);
  if (!plan) return malformedReply(result.data);

  return NextResponse.json({ exercises: plan });
}
