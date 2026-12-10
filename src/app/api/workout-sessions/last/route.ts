import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { isDateOnly, parseDateOnlyUTC, requestToday, utcDateString } from "@/lib/date";

/**
 * The user's most recent workout before `before` (default: their today) in
 * which they completed at least one set, with its exercises in order; null if
 * there is none.
 */
export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const beforeParam = req.nextUrl.searchParams.get("before");
  if (beforeParam != null && !isDateOnly(beforeParam)) {
    return NextResponse.json({ error: "before must be YYYY-MM-DD" }, { status: 400 });
  }
  const before = parseDateOnlyUTC(beforeParam ?? requestToday(req));

  const session = await prisma.workoutSession.findFirst({
    where: {
      userId: userId!,
      date: { lt: before },
      exerciseLogs: { some: { sets: { some: { completed: true } } } },
    },
    orderBy: { date: "desc" },
    select: {
      date: true,
      exerciseLogs: {
        orderBy: { order: "asc" },
        select: { exercise: { select: { id: true, name: true, muscleGroup: true } } },
      },
    },
  });

  if (!session) return NextResponse.json(null);

  return NextResponse.json({
    date: utcDateString(session.date),
    exercises: session.exerciseLogs.map((log) => log.exercise),
  });
}
