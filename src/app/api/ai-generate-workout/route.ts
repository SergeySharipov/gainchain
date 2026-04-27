import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-utils";
import { prisma } from "@/lib/prisma";
import { generateJsonWithFallback } from "@/lib/ai-generate";

export type GeneratedExercise = {
  exerciseId: string;
  name: string;
  muscleGroup: string;
  sets: { weight: number; reps: number }[];
};

export async function POST(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "AI generation is not configured" },
      { status: 503 },
    );
  }

  const body = await req.json();
  const prompt =
    typeof body.prompt === "string"
      ? body.prompt.slice(0, 500).replace(/[<>]/g, "")
      : "";

  if (!prompt.trim()) {
    return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
  }

  const exercises = await prisma.exercise.findMany({
    select: { id: true, name: true, muscleGroup: true },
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
- Keep weights in lb as-is (do not convert)
- BW (bodyweight) sets → weight: 0
- For time-based sets (e.g. "1 min") → weight: 0, reps: duration in seconds (e.g. 60)
- If the user provides no data, pick 3-5 exercises and suggest realistic sets and weights in lb
- Use compact JSON with no extra whitespace

Output format (exactly this structure):
{"exercises":[{"exerciseId":"id","name":"name","muscleGroup":"GROUP","sets":[{"weight":60,"reps":10}]}]}`;

  const result = await generateJsonWithFallback<{ exercises: GeneratedExercise[] }>(
    apiKey,
    `${systemPrompt}\n\nUser request: ${prompt}`,
  );

  if (!result.ok) return result.response;

  const validIds = new Set(exercises.map((e) => e.id));
  const validated = result.data.exercises
    .filter((e) => validIds.has(e.exerciseId))
    .slice(0, 8)
    .map((e) => ({
      ...e,
      sets: e.sets.slice(0, 6).map((s) => ({
        weight: Math.max(0, Math.min(Number(s.weight) || 0, 2000)),
        reps: Math.max(1, Math.min(Number(s.reps) || 10, 100)),
      })),
    }));

  return NextResponse.json({ exercises: validated });
}
