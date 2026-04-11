import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const now = new Date();

  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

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
    for (const session of sessions) {
      for (const log of session.exerciseLogs) {
        const completed = log.sets.filter((s) => s.completed);
        totalSets += completed.length;
        totalVolume += completed.reduce((acc, s) => acc + (s.weight ?? 0) * (s.reps ?? 0), 0);
      }
    }
    return { sessions: sessions.length, sets: totalSets, volume: Math.round(totalVolume) };
  }

  const thisMonth = aggregate(thisMonthSessions);
  const lastMonth = aggregate(lastMonthSessions);

  return NextResponse.json({ thisMonth, lastMonth });
}
