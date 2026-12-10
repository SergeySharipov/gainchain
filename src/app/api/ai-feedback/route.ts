import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { generateTextWithFallback } from "@/lib/ai-generate";
import { parseDateOnlyUTC, requestToday, utcDateString } from "@/lib/date";
import { gymDayWhere } from "@/lib/gym-day";
import { buildFeedbackPrompt } from "./prompt";

// Sessions fed to the recency and progression summaries; the newest few are also shown set by set.
const HISTORY_SESSIONS = 12;
const FREQUENCY_WINDOW_DAYS = 28;

const logInclude = (completedOnly: boolean) =>
  ({
    where: completedOnly ? { sets: { some: { completed: true } } } : undefined,
    include: {
      exercise: true,
      sets: {
        where: completedOnly ? { completed: true } : undefined,
        orderBy: { setNumber: "asc" },
      },
    },
    orderBy: { order: "asc" },
  }) satisfies Prisma.WorkoutSession$exerciseLogsArgs;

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
export async function POST(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "AI feedback is not configured (missing GEMINI_API_KEY)." },
      { status: 503 },
    );
  }

  const today = requestToday(req);
  const todayDate = parseDateOnlyUTC(today);
  const windowStart = new Date(todayDate);
  windowStart.setUTCDate(windowStart.getUTCDate() - FREQUENCY_WINDOW_DAYS);

  const [todaySession, history, gymDays, categories, measurements] = await Promise.all([
    prisma.workoutSession.findFirst({
      where: { userId: userId!, date: todayDate },
      include: { exerciseLogs: logInclude(false) },
    }),
    // Sessions opened but never trained would read as missed days, so only
    // sessions with a completed set count as history.
    prisma.workoutSession.findMany({
      where: {
        userId: userId!,
        date: { lt: todayDate },
        exerciseLogs: { some: { sets: { some: { completed: true } } } },
      },
      orderBy: { date: "desc" },
      take: HISTORY_SESSIONS,
      include: { exerciseLogs: logInclude(true) },
    }),
    prisma.workoutSession.findMany({
      where: { userId: userId!, date: { gte: windowStart, lt: todayDate }, ...gymDayWhere },
      select: { date: true },
      orderBy: { date: "asc" },
    }),
    prisma.measurementCategory.findMany({
      where: { userId: userId! },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.bodyMeasurement.findMany({
      where: { userId: userId! },
      orderBy: { date: "desc" },
    }),
  ]);

  const prompt = buildFeedbackPrompt({
    today,
    todayLogs: todaySession?.exerciseLogs ?? [],
    history: history.map((s) => ({ date: utcDateString(s.date), logs: s.exerciseLogs })),
    gymDays: [...new Set(gymDays.map((s) => utcDateString(s.date)))],
    frequencyWindowDays: FREQUENCY_WINDOW_DAYS,
    measurements: categories.map((cat) => ({
      label: cat.label,
      entries: measurements
        .filter((m) => m.type === cat.key)
        .slice(0, 5)
        .map((m) => ({ date: utcDateString(m.date), value: m.value, unit: m.unit })),
    })),
  });

  const result = await generateTextWithFallback(apiKey, prompt, 1024);

  if (!result.ok) return result.response;

  const message = result.data;

  try {
    const saved = await prisma.aiFeedback.create({
      data: { userId: userId!, message },
    });
    return NextResponse.json({ message, createdAt: saved.createdAt.toISOString() });
  } catch (err: unknown) {
    if (isMissingTableError(err)) {
      return NextResponse.json(
        { error: "AI feedback table is missing. Run database migrations and try again." },
        { status: 503 },
      );
    }
    console.error("[ai-feedback] save error:", err);
    return NextResponse.json(
      { error: "Failed to save AI feedback. Please try again." },
      { status: 500 },
    );
  }
}
