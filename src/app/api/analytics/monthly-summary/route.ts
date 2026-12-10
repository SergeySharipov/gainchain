import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { utcMonthToDateRanges } from "@/lib/date";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { thisMonth: thisRange, lastMonth: lastRange } = utcMonthToDateRanges();

  const include = {
    exerciseLogs: {
      include: { sets: true, exercise: { select: { isTimeBased: true } } },
    },
  } as const;

  const [thisMonthSessions, lastMonthSessions] = await Promise.all([
    prisma.workoutSession.findMany({
      where: { userId: userId!, date: { gte: thisRange.start, lte: thisRange.end } },
      include,
    }),
    prisma.workoutSession.findMany({
      where: { userId: userId!, date: { gte: lastRange.start, lte: lastRange.end } },
      include,
    }),
  ]);

  function aggregate(sessions: typeof thisMonthSessions) {
    let totalSets = 0;
    let totalVolume = 0;
    let completedSessions = 0;
    for (const session of sessions) {
      let sessionHasCompleted = false;
      for (const log of session.exerciseLogs) {
        const completed = log.sets.filter((s) => s.completed);
        if (completed.length > 0) sessionHasCompleted = true;
        totalSets += completed.length;
        // Time-based exercises store seconds in `reps`, so weight × reps isn't volume.
        if (!log.exercise.isTimeBased) {
          totalVolume += completed.reduce((acc, s) => acc + (s.weight ?? 0) * (s.reps ?? 0), 0);
        }
      }
      if (sessionHasCompleted) completedSessions++;
    }
    return { sessions: completedSessions, sets: totalSets, volume: Math.round(totalVolume) };
  }

  const thisMonth = aggregate(thisMonthSessions);
  const lastMonth = aggregate(lastMonthSessions);

  return NextResponse.json({ thisMonth, lastMonth });
}
