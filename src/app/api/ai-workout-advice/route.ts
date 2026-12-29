import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AI_COACH_MODEL_CHAIN, VALIDATION } from "@/constants";
import { generateJsonWithFallback, malformedReply } from "@/lib/ai-generate";
import { requireAuth } from "@/lib/auth-utils";
import { parseDateOnlyUTC, requestToday, utcDateString } from "@/lib/date";
import { sanitizeGeneratedPlan } from "@/lib/generated-workout";
import { prisma } from "@/lib/prisma";
import { rateLimit, refundRateLimit } from "@/lib/rate-limit";
import { dateOnly, parseBody } from "@/lib/request-body";
import { ADVICE_SYSTEM_PROMPT, buildAdvicePrompt, MAX_SUGGESTIONS } from "./prompt";

// Longer than AI_TIMEOUTS_MS.TOTAL, so a slow model can fall back to the next.
export const maxDuration = 60;

/** Sessions before this one the coach sees: about two weeks of training. */
const HISTORY_SESSIONS = 8;

const adviceSchema = z.object({
  date: dateOnly,
  question: z
    .string("Question is required")
    .trim()
    .min(1, "Question is required")
    .max(
      VALIDATION.WORKOUT_QUESTION_MAX_LENGTH,
      `Question must be ${VALIDATION.WORKOUT_QUESTION_MAX_LENGTH} characters or fewer`,
    ),
});

const replySchema = z.object({
  answer: z.string().trim().min(1),
  exercises: z.array(z.unknown()).catch([]),
});

// POST: answer a question about one day's workout, with exercises to add if any are worth it.
export async function POST(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "AI advice is not configured" }, { status: 503 });
  }

  const { data, error: invalid } = await parseBody(req, adviceSchema, { nameField: false });
  if (invalid) return invalid;
  const { date, question } = data;

  const limited = await rateLimit("AI", userId);
  if (limited) return limited;

  const day = parseDateOnlyUTC(date);
  const [user, session, history, exercises] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { focus: true } }),
    prisma.workoutSession.findFirst({
      where: { userId, date: day },
      include: {
        exerciseLogs: {
          include: { exercise: true, sets: { orderBy: { setNumber: "asc" } } },
          orderBy: { order: "asc" },
        },
      },
    }),
    prisma.workoutSession.findMany({
      where: {
        userId,
        date: { lt: day },
        exerciseLogs: { some: { sets: { some: { completed: true } } } },
      },
      orderBy: { date: "desc" },
      take: HISTORY_SESSIONS,
      include: {
        exerciseLogs: {
          where: { sets: { some: { completed: true } } },
          include: {
            exercise: true,
            sets: { where: { completed: true }, orderBy: { setNumber: "asc" } },
          },
          orderBy: { order: "asc" },
        },
      },
    }),
    prisma.exercise.findMany({
      select: { id: true, name: true, muscleGroup: true, isTimeBased: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const logs = session?.exerciseLogs ?? [];
  const result = await generateJsonWithFallback<unknown>(
    apiKey,
    buildAdvicePrompt({
      date,
      today: requestToday(req),
      logs,
      history: history.map((s) => ({ date: utcDateString(s.date), logs: s.exerciseLogs })),
      focus: user?.focus ?? null,
      exercises,
      question,
    }),
    1024,
    ADVICE_SYSTEM_PROMPT,
    AI_COACH_MODEL_CHAIN,
  );

  if (!result.ok) {
    if (result.refund) await refundRateLimit("AI", userId);
    return result.response;
  }

  const reply = replySchema.safeParse(result.data);
  if (!reply.success) return malformedReply(result.data);

  // Leaves out what is already in the workout, and an exercise suggested twice.
  const taken = new Set(logs.map((log) => log.exerciseId));
  const suggestions = (sanitizeGeneratedPlan(reply.data, exercises) ?? [])
    .filter(({ exerciseId }) => !taken.has(exerciseId) && taken.add(exerciseId))
    .slice(0, MAX_SUGGESTIONS);

  return NextResponse.json({ answer: reply.data.answer, exercises: suggestions });
}
