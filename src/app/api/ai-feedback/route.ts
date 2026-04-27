import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { AI_COACH } from "@/constants";
import { localDateString, utcDateString } from "@/lib/date";

const SYSTEM_PROMPT = `You are GainChain AI Coach — a knowledgeable, neuroscience-informed fitness analyst.

You will receive:
- Today's workout (may be empty)
- The user's last 6 recorded workouts with exercises, sets, weights, reps, and dates
- The user's body measurements (last 5 entries per category) with dates

Your job: give personalised, actionable feedback covering these four areas (use these exact bold headers):

**Today's Plan** — If today's workout is empty, recommend what muscle groups / exercises to train based on recency in the workout history (what's been neglected, what might be overdue). If today already has exercises, briefly comment on the selection.

**Progress Check** — Analyse body measurements. Note trends (what's growing, shrinking, stable). Flag any categories last recorded more than 2 weeks ago as stale — note the last date. Highlight positive changes with specifics.

**Training Patterns** — Assess workout frequency, muscle group balance (any consistently skipped?), and progressive overload (are weights / reps increasing across sessions?). Call out what's going well and what to improve.

**Actionable Tips** — 2-3 concrete, specific things to do differently in the next 1-2 weeks.

Rules:
- Use actual numbers from the data, don't be vague
- Be direct and honest, not just encouraging
- Total response: 180-260 words
- Use markdown: bold headers, bullet points for tips`;

function formatDate(d: Date): string {
  return utcDateString(d);
}

function isMissingTableError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2021";
}

// GET — return the most recent saved feedback
export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  try {
    const feedback = await prisma.aiFeedback.findFirst({
      where: { userId: userId! },
      orderBy: { createdAt: "desc" },
    });

    if (!feedback) return NextResponse.json(null);

    return NextResponse.json({
      message: feedback.message,
      createdAt: feedback.createdAt.toISOString(),
    });
  } catch (err: unknown) {
    if (isMissingTableError(err)) {
      return NextResponse.json(
        { error: "AI feedback table is missing. Run database migrations and try again." },
        { status: 503 },
      );
    }
    console.error("[ai-feedback] fetch error:", err);
    return NextResponse.json(
      { error: "Failed to load AI feedback." },
      { status: 500 },
    );
  }
}

// POST — generate new feedback and save it
export async function POST() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "AI feedback is not configured (missing GEMINI_API_KEY)." },
      { status: 503 },
    );
  }

  // Fetch last 7 sessions (may include today)
  const recentSessions = await prisma.workoutSession.findMany({
    where: { userId: userId! },
    orderBy: { date: "desc" },
    take: 7,
    include: {
      exerciseLogs: {
        include: {
          exercise: true,
          sets: { orderBy: { setNumber: "asc" } },
        },
        orderBy: { order: "asc" },
      },
    },
  });

  const todayStr = localDateString();
  const todaySession = recentSessions.find((s) => formatDate(s.date) === todayStr);
  const pastSessions = recentSessions
    .filter((s) => formatDate(s.date) !== todayStr)
    .slice(0, 6);

  const todayBlock =
    todaySession && todaySession.exerciseLogs.length > 0
      ? todaySession.exerciseLogs
          .map((log) => {
            const sets = log.sets
              .map((s) => `${s.weight}lb×${s.reps}`)
              .join(", ");
            return `- ${log.exercise.name} (${log.exercise.muscleGroup})${sets ? ": " + sets : " — no sets yet"}`;
          })
          .join("\n")
      : "Empty — no exercises logged yet.";

  const historyBlock =
    pastSessions.length > 0
      ? pastSessions
          .map((s) => {
            const date = formatDate(s.date);
            if (s.exerciseLogs.length === 0) return `${date}: (no exercises)`;
            const exercises = s.exerciseLogs
              .map((log) => {
                const sets = log.sets
                  .map((st) => `${st.weight}lb×${st.reps}`)
                  .join(", ");
                return `  - ${log.exercise.name} (${log.exercise.muscleGroup})${sets ? ": " + sets : ""}`;
              })
              .join("\n");
            return `${date}:\n${exercises}`;
          })
          .join("\n\n")
      : "No prior workout history.";

  // Measurements — last 5 per category
  const categories = await prisma.measurementCategory.findMany({
    where: { userId: userId! },
    orderBy: { sortOrder: "asc" },
  });

  let measurementsBlock = "No body measurements recorded.";
  if (categories.length > 0) {
    const blocks: string[] = [];
    for (const cat of categories) {
      const entries = await prisma.bodyMeasurement.findMany({
        where: { userId: userId!, type: cat.key },
        orderBy: { date: "desc" },
        take: 5,
      });
      if (entries.length > 0) {
        const rows = entries
          .map((e) => `  ${formatDate(e.date)}: ${e.value} ${e.unit}`)
          .join("\n");
        blocks.push(`${cat.label}:\n${rows}`);
      }
    }
    if (blocks.length > 0) measurementsBlock = blocks.join("\n\n");
  }

  const userPrompt = `Today is ${todayStr}.

## Today's Workout
${todayBlock}

## Last 6 Recorded Workouts
${historyBlock}

## Body Measurements (last 5 per category)
${measurementsBlock}`;

  const MODEL_FALLBACK_CHAIN = [
    AI_COACH.MODEL,
    "gemini-3.1-flash-preview",
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
  ].filter((m, i, a) => a.indexOf(m) === i); // deduplicate

  const genAI = new GoogleGenerativeAI(apiKey);
  let lastErr: unknown;

  for (const modelId of MODEL_FALLBACK_CHAIN) {
    try {
      const model = genAI.getGenerativeModel({ model: modelId });
      const result = await model.generateContent({
        contents: [
          {
            role: "user",
            parts: [{ text: `${SYSTEM_PROMPT}\n\n${userPrompt}` }],
          },
        ],
        generationConfig: { maxOutputTokens: 1024 },
      });

      const message = result.response.text();
      const saved = await prisma.aiFeedback.create({
        data: { userId: userId!, message },
      });

      return NextResponse.json({
        message,
        createdAt: saved.createdAt.toISOString(),
      });
    } catch (err: unknown) {
      if (isMissingTableError(err)) {
        return NextResponse.json(
          { error: "AI feedback table is missing. Run database migrations and try again." },
          { status: 503 },
        );
      }
      const e = err as { status?: number; errorDetails?: { "@type": string; retryDelay?: string }[] };
      if (e?.status === 429) {
        const retryDetail = e.errorDetails?.find((d) => d["@type"]?.includes("RetryInfo"));
        const retryStr = retryDetail?.retryDelay ?? "60s";
        const retrySeconds = parseInt(retryStr) || 60;
        return NextResponse.json(
          { error: "quota_exceeded", retrySeconds },
          { status: 429 },
        );
      }
      if (e?.status === 503) {
        console.warn(`[ai-feedback] ${modelId} unavailable, trying next model`);
        lastErr = err;
        continue;
      }
      console.error("[ai-feedback] generation error:", err);
      return NextResponse.json(
        { error: "Failed to generate AI feedback. Please try again." },
        { status: 500 },
      );
    }
  }

  console.error("[ai-feedback] all models unavailable:", lastErr);
  return NextResponse.json(
    { error: "all_models_unavailable" },
    { status: 503 },
  );
}
