import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { localDateString } from "@/lib/utils";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const eightWeeksAgo = new Date();
  eightWeeksAgo.setDate(eightWeeksAgo.getDate() - 56);

  const sessions = await prisma.workoutSession.findMany({
    where: {
      userId: userId!,
      date: { gte: eightWeeksAgo },
    },
    include: {
      exerciseLogs: {
        include: { sets: true },
      },
    },
    orderBy: { date: "asc" },
  });

  // Group by week
  const weeks: Record<
    string,
    { volume: number; sets: number; sessions: number }
  > = {};

  sessions.forEach((session) => {
    const d = new Date(session.date);
    const weekStart = new Date(d);
    weekStart.setDate(d.getDate() - d.getDay());
    const key = localDateString(weekStart);

    if (!weeks[key]) weeks[key] = { volume: 0, sets: 0, sessions: 0 };
    weeks[key].sessions++;

    session.exerciseLogs.forEach((log) => {
      log.sets.filter((s) => s.completed).forEach((set) => {
        weeks[key].volume += (set.weight ?? 0) * (set.reps ?? 0);
        weeks[key].sets++;
      });
    });
  });

  const data = Object.entries(weeks).map(([week, stats]) => ({
    week,
    ...stats,
    volume: Math.round(stats.volume),
  }));

  return NextResponse.json(data);
}
