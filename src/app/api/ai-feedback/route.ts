import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { generateTextWithFallback } from "@/lib/ai-generate";
import { generateWithOpenRouter } from "@/lib/openrouter";
import { AI_COACH_MODEL_CHAIN, AI_MODEL_FALLBACK_CHAIN, AI_TIMEOUTS_MS } from "@/constants";
import { diffDateOnlyDays, parseDateOnlyUTC, requestToday, utcDateString } from "@/lib/date";
import { loadGoals } from "@/lib/goal-values";
import { gymDayWhere } from "@/lib/gym-day";
import { weekProgress, weekStartOf, weekStreak } from "@/lib/habit";
import { limitAi, refundAi } from "@/lib/rate-limit";
import { reportError } from "@/lib/report-error";
import { findPRs } from "@/lib/strength";
import { weekGymDays } from "@/lib/today";
import { findGoalForWeek } from "@/lib/weekly-goal";
import { buildFeedbackPrompt, feedbackSystemPrompt, REACHED_RECENT_DAYS, type FeedbackInput } from "./prompt";

// A Flash model with thinking can take half a minute; leave it room.
export const maxDuration = 60;

// Sessions fed to the progression and volume summaries; the newest few are also
// shown set by set. At least 13, so daily training still fills the 14-day volume.
const HISTORY_SESSIONS = 16;
// Room for the longest reply the prompt asks for, with several goals.
const MAX_OUTPUT_TOKENS = 1536;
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
      where: { userId },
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
    reportError(err, "ai-feedback");
    return NextResponse.json(
      { error: "Failed to load AI feedback." },
      { status: 500 },
    );
  }
}

/** DeepSeek through OpenRouter when it is set up, else or failing that Gemini. */
async function generateFeedback(geminiKey: string, prompt: string, system: string) {
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  const started = Date.now();
  if (openRouterKey) {
    const text = await generateWithOpenRouter(openRouterKey, prompt, system);
    if (text) return { ok: true as const, data: text };
  }
  const timeLeft = AI_TIMEOUTS_MS.TOTAL - (Date.now() - started);
  // The full Flash model can use up its whole turn; try it only if a Lite model still fits after it.
  const models =
    timeLeft >= AI_TIMEOUTS_MS.THINKING_MODEL + 10_000 ? AI_COACH_MODEL_CHAIN : AI_MODEL_FALLBACK_CHAIN;
  return generateTextWithFallback(geminiKey, prompt, MAX_OUTPUT_TOKENS, system, models, timeLeft);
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

  const limited = await limitAi(userId);
  if (limited) return limited;

  const today = requestToday(req);
  const todayDate = parseDateOnlyUTC(today);
  const windowStart = new Date(todayDate);
  windowStart.setUTCDate(windowStart.getUTCDate() - FREQUENCY_WINDOW_DAYS);

  const [user, todaySession, history, gymDaySessions, goals, goalForWeek, categories, measurements, doneSets] =
    await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { focus: true } }),
      prisma.workoutSession.findFirst({
        where: { userId, date: todayDate },
        include: { exerciseLogs: logInclude(false) },
      }),
      // Sessions opened but never trained would read as missed days, so only
      // sessions with a completed set count as history.
      prisma.workoutSession.findMany({
        where: {
          userId,
          date: { lt: todayDate },
          exerciseLogs: { some: { sets: { some: { completed: true } } } },
        },
        orderBy: { date: "desc" },
        take: HISTORY_SESSIONS,
        include: { exerciseLogs: logInclude(true) },
      }),
      // All gym days up to today: the weekly goal and the streak depend on every earlier week.
      prisma.workoutSession.findMany({
        where: { userId, date: { lte: todayDate }, ...gymDayWhere },
        select: { date: true },
        orderBy: { date: "asc" },
      }),
      loadGoals(userId),
      findGoalForWeek(userId),
      prisma.measurementCategory.findMany({
        where: { userId },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.bodyMeasurement.findMany({
        where: { userId },
        orderBy: { date: "desc" },
      }),
      // All completed sets: a PR needs the best before it.
      prisma.exerciseSet.findMany({
        where: {
          completed: true,
          exerciseLog: { session: { userId, date: { lte: todayDate } } },
        },
        select: {
          weight: true,
          reps: true,
          exerciseLog: {
            select: {
              exercise: { select: { id: true, name: true } },
              session: { select: { date: true } },
            },
          },
        },
        orderBy: { exerciseLog: { session: { date: "asc" } } },
      }),
    ]);

  const allGymDays = [...new Set(gymDaySessions.map((s) => utcDateString(s.date)))];
  const windowStartKey = utcDateString(windowStart);
  const target = goalForWeek(weekStartOf(today));
  const progress = target != null ? weekProgress(allGymDays, today, target) : null;
  const week = {
    target,
    done: progress?.done ?? weekGymDays(allGymDays, today).filter(Boolean).length,
    daysLeft: progress?.daysLeft ?? 0,
    reachable: progress?.reachable ?? true,
    streak: target != null ? weekStreak(allGymDays, today, goalForWeek) : 0,
  };

  const setRows = doneSets.map((set) => ({
    exerciseId: set.exerciseLog.exercise.id,
    exerciseName: set.exerciseLog.exercise.name,
    weight: set.weight ?? 0,
    reps: set.reps ?? 0,
    dateKey: utcDateString(set.exerciseLog.session.date),
  }));
  const prs = findPRs(setRows).filter((pr) => pr.dateKey >= windowStartKey);

  // Where each goal started from, for its pace: an exercise goal from the best
  // result before its start day, 0 for a lift never done before.
  // A goal reached over a week ago is old news; leaving it out keeps the
  // feedback on what is still open.
  const openGoals = goals.filter(
    (goal) => goal.reachedAt == null || diffDateOnlyDays(goal.reachedAt, today) <= REACHED_RECENT_DAYS,
  );
  const feedbackGoals = openGoals.map((goal) => {
    if (goal.type !== "EXERCISE") return { ...goal, baseline: goal.startValue };
    let best = 0;
    for (const set of setRows) {
      if (set.exerciseId !== goal.exerciseId || set.dateKey >= goal.startDate || set.reps <= 0) continue;
      best = Math.max(best, goal.metric === "REPS" ? set.reps : set.weight);
    }
    return { ...goal, baseline: best };
  });

  // Body measurements matter here for the ones a goal is about, or all of
  // them once the user wrote a focus: it may be about any of them.
  const focus = user?.focus ?? null;
  const goalKeys = new Set(openGoals.flatMap((g) => (g.measurementKey ? [g.measurementKey] : [])));

  const input: FeedbackInput = {
    today,
    todayLogs: todaySession?.exerciseLogs ?? [],
    history: history.map((s) => ({ date: utcDateString(s.date), logs: s.exerciseLogs })),
    gymDays: allGymDays.filter((d) => d >= windowStartKey && d < today),
    frequencyWindowDays: FREQUENCY_WINDOW_DAYS,
    week,
    goals: feedbackGoals,
    prs,
    measurements: categories
      .filter((cat) => focus != null || goalKeys.has(cat.key))
      .map((cat) => ({
        label: cat.label,
        entries: measurements
          .filter((m) => m.type === cat.key)
          .slice(0, 5)
          .map((m) => ({ date: utcDateString(m.date), value: m.value, unit: m.unit })),
      })),
    focus,
  };

  const result = await generateFeedback(apiKey, buildFeedbackPrompt(input), feedbackSystemPrompt(input));

  if (!result.ok) {
    if (result.refund) await refundAi(userId);
    return result.response;
  }

  const message = result.data;

  try {
    const saved = await prisma.aiFeedback.create({
      data: { userId, message },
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
    reportError(err, "ai-feedback");
    return NextResponse.json(
      { error: "Failed to save AI feedback. Please try again." },
      { status: 500 },
    );
  }
}
