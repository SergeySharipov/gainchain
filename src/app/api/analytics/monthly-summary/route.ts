import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { utcMonthRangeFromDate } from "@/lib/date";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { start: startOfThisMonth } = utcMonthRangeFromDate(new Date(), 0);
  const { start: startOfLastMonth, end: endOfLastMonth } = utcMonthRangeFromDate(
    new Date(),
    -1,
  );

  const [thisMonthSessions, lastMonthSessions] = await Promise.all([
    prisma.workoutSession.findMany({
      where: { userId: userId!, date: { gte: startOfThisMonth } },
      include: { exerciseLogs: { include: { sets: true } } },
    }),
    prisma.workoutSession.findMany({
      where: { userId: userId!, date: { gte: startOfLastMonth, lte: endOfLastMonth } },
      include: { exerciseLogs: { include: { sets: true } } },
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
        totalVolume += completed.reduce((acc, s) => acc + (s.weight ?? 0) * (s.reps ?? 0), 0);
      }
      if (sessionHasCompleted) completedSessions++;
    }
    return { sessions: completedSessions, sets: totalSets, volume: Math.round(totalVolume) };
  }

  const thisMonth = aggregate(thisMonthSessions);
  const lastMonth = aggregate(lastMonthSessions);

  return NextResponse.json({ thisMonth, lastMonth });
}
