import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-utils";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { prisma } from "@/lib/prisma";
import { AI_COACH } from "@/constants";
import type { GeneratedExercise } from "../ai-generate-workout/route";

export async function POST() {
  const { userId, error } = await requireAuth();
  if (error) return error;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "AI generation is not configured" },
      { status: 503 },
    );
  }

  const [sessions, exercises] = await Promise.all([
    prisma.workoutSession.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: 5,
      include: {
        exerciseLogs: {
          include: {
            exercise: { select: { id: true, name: true, muscleGroup: true } },
            sets: {
              select: { weight: true, reps: true, completed: true },
              orderBy: { setNumber: "asc" },
            },
          },
        },
      },
    }),
    prisma.exercise.findMany({
      select: { id: true, name: true, muscleGroup: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const exerciseList = exercises
    .map((e) => `${e.id} | ${e.name} | ${e.muscleGroup}`)
    .join("\n");

  const historySummary = sessions
    .map((session) => {
      const date = session.date.toISOString().split("T")[0];
      const logs = session.exerciseLogs
        .map((log) => {
          const completedSets = log.sets.filter((s) => s.completed);
          const setsStr =
            completedSets.length > 0
              ? completedSets
                  .map((s) => `${s.weight ?? 0}lb×${s.reps ?? 0}rep`)
                  .join(", ")
              : "no completed sets";
          return `  - ${log.exercise.name} (${log.exercise.muscleGroup}): ${setsStr}`;
        })
        .join("\n");
      return `${date}:\n${logs}`;
    })
    .join("\n\n");

  const systemPrompt = `You are a hypertrophy-focused gym coach. Output ONLY a raw JSON object — no markdown, no code fences, no explanation. Start with { and end with }.

Available exercises (format: id | name | muscleGroup):
${exerciseList}

User's last 5 workouts:
${historySummary || "No workout history found."}

Task: Generate today's workout plan optimized for hypertrophy (muscle gain).

Rules:
- ONLY use exercises from the available list above (use exact ids from the list)
- Analyze which muscle groups were least trained across the past 5 sessions and prioritize those today
- Do NOT add exercises not in the available list
- Base sets/reps/weight on the user's recent history for each exercise
- Allow 0–20 lb weight increases from the last session for progressive overload
- If no history exists for an exercise, use conservative beginner-friendly weights
- Pick 4–6 exercises total
- 3–5 sets per exercise, 8–15 reps per set (hypertrophy range)
- Use compact JSON with no extra whitespace

Output format (exactly this structure):
{"exercises":[{"exerciseId":"id","name":"name","muscleGroup":"GROUP","sets":[{"weight":60,"reps":10}]}]}`;

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: AI_COACH.MODEL });

    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: systemPrompt }] }],
      generationConfig: { maxOutputTokens: 2048 },
    });

    const text = result.response.text();
    console.log(
      "[ai-auto-plan] raw response:",
      JSON.stringify(text).slice(0, 500),
    );

    const match = text.match(/\{[\s\S]*\}/);
    if (!match)
      throw new Error(
        `No JSON found in response. Raw: ${JSON.stringify(text).slice(0, 200)}`,
      );

    const parsed = JSON.parse(match[0]) as { exercises: GeneratedExercise[] };
    const validIds = new Set(exercises.map((e) => e.id));
    const validated = parsed.exercises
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
  } catch (err) {
    console.error("[ai-auto-plan]", err);
    return NextResponse.json(
      { error: "Failed to generate plan. Please try again." },
      { status: 500 },
    );
  }
}
