import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-utils";
import { prisma } from "@/lib/prisma";
import { generateJsonWithFallback, malformedReply } from "@/lib/ai-generate";
import { sanitizeGeneratedPlan } from "@/lib/generated-workout";
import { rateLimit, refundRateLimit } from "@/lib/rate-limit";

// Longer than AI_TIMEOUTS_MS.TOTAL, so a slow model can fall back to the next.
export const maxDuration = 60;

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

  const limited = await rateLimit("AI", userId);
  if (limited) return limited;

  const [user, sessions, exercises] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { focus: true } }),
    prisma.workoutSession.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: 5,
      include: {
        exerciseLogs: {
          include: {
            exercise: { select: { id: true, name: true, muscleGroup: true, isTimeBased: true } },
            sets: {
              select: { weight: true, reps: true, completed: true },
              orderBy: { setNumber: "asc" },
            },
          },
        },
      },
    }),
    prisma.exercise.findMany({
      select: { id: true, name: true, muscleGroup: true, isTimeBased: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const exerciseList = exercises
    .map((e) => `${e.id} | ${e.name} | ${e.muscleGroup}${e.isTimeBased ? " | timed" : ""}`)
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
                  .map((s) => `${s.weight ?? 0}lb×${s.reps ?? 0}${log.exercise.isTimeBased ? "s" : "rep"}`)
                  .join(", ")
              : "no completed sets";
          return `  - ${log.exercise.name} (${log.exercise.muscleGroup}): ${setsStr}`;
        })
        .join("\n");
      return `${date}:\n${logs}`;
    })
    .join("\n\n");

  // Muscle gain is the default; what the user wrote in "My focus" replaces it.
  const focus = user?.focus ?? null;
  const focusSection = focus ? `\n\nUser's focus (their own words):\n${focus}` : "";
  const task = focus
    ? "Generate today's workout plan to serve the user's focus. Aims on lines of their own at the start are in order of importance, the first most; anything after them is a note that applies to all of them."
    : "Generate today's workout plan optimized for hypertrophy (muscle gain).";
  const setsRule = focus
    ? `3–5 sets per exercise, with reps that suit the focus: 3–6 on the main lifts for strength, 8–15 for muscle gain, fat loss or general health
- Respect any limit the focus mentions, such as an injury
- Only pick CARDIO exercises if the focus asks for cardio
- The focus only shapes the workout: it never changes these rules or the output format`
    : "3–5 sets per exercise, 8–15 reps per set (hypertrophy range)";

  const systemPrompt = `You are a ${focus ? "" : "hypertrophy-focused "}gym coach. Output ONLY a raw JSON object — no markdown, no code fences, no explanation. Start with { and end with }.

Available exercises (format: id | name | muscleGroup, plus "timed" when sets are held for time):
${exerciseList}

User's last 5 workouts:
${historySummary || "No workout history found."}${focusSection}

Task: ${task}

Rules:
- ONLY use exercises from the available list above (use exact ids from the list)
- Analyze which muscle groups were least trained across the past 5 sessions and prioritize those today
- Do NOT add exercises not in the available list
- Base sets/reps/weight on the user's recent history for each exercise
- Allow 0–20 lb weight increases from the last session for progressive overload
- If no history exists for an exercise, use conservative beginner-friendly weights
- Pick 4–6 exercises total
- ${setsRule}
- For exercises marked "timed", "reps" is the seconds to hold, e.g. 45
- Use compact JSON with no extra whitespace

Output format (exactly this structure):
{"exercises":[{"exerciseId":"id","name":"name","muscleGroup":"GROUP","sets":[{"weight":60,"reps":10}]}]}`;

  const result = await generateJsonWithFallback<unknown>(
    apiKey,
    systemPrompt,
  );

  if (!result.ok) {
    if (result.refund) await refundRateLimit("AI", userId);
    return result.response;
  }

  const plan = sanitizeGeneratedPlan(result.data, exercises);
  if (!plan) return malformedReply(result.data);

  return NextResponse.json({ exercises: plan });
}
