import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { utcWeekRange } from "@/lib/date";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { start: startOfWeek, end: endOfWeek } = utcWeekRange();

  const sessions = await prisma.workoutSession.findMany({
    where: {
      userId: userId!,
      date: { gte: startOfWeek, lte: endOfWeek },
      exerciseLogs: { some: { sets: { some: { completed: true } } } },
    },
    select: { date: true },
    orderBy: { date: "asc" },
  });

  return NextResponse.json(sessions);
}
