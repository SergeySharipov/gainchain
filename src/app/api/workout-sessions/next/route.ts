import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { isDateOnly, parseDateOnlyUTC, requestToday, utcDateString } from "@/lib/date";
import { nextWorkout } from "@/lib/next-workout";

// Enough sessions to see a full rotation of any common split, twice.
const HISTORY_SESSIONS = 12;

/**
 * The workout to suggest for `before` (default: the user's today): of their
 * recent workouts with a completed set, the one training the muscle group gone
 * untrained longest (see nextWorkout), with its exercises in order; null if
 * there is none. Each exercise carries its completed sets, so the workout can
 * be added again as a plan.
 */
export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const beforeParam = req.nextUrl.searchParams.get("before");
  if (beforeParam != null && !isDateOnly(beforeParam)) {
    return NextResponse.json({ error: "before must be YYYY-MM-DD" }, { status: 400 });
  }
  const before = parseDateOnlyUTC(beforeParam ?? requestToday(req));

  const sessions = await prisma.workoutSession.findMany({
    where: {
      userId,
      date: { lt: before },
      exerciseLogs: { some: { sets: { some: { completed: true } } } },
    },
    orderBy: { date: "desc" },
    take: HISTORY_SESSIONS,
    select: {
      date: true,
      exerciseLogs: {
        orderBy: { order: "asc" },
        select: {
          exercise: { select: { id: true, name: true, muscleGroup: true, isTimeBased: true } },
          sets: {
            where: { completed: true },
            orderBy: { setNumber: "asc" },
            select: { weight: true, reps: true },
          },
        },
      },
    },
  });

  return NextResponse.json(
    nextWorkout(
      sessions.map((s) => ({
        date: utcDateString(s.date),
        exercises: s.exerciseLogs.map((log) => ({ ...log.exercise, sets: log.sets })),
      })),
    ),
  );
}
