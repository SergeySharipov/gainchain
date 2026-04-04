import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { localDateString } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const month = parseInt(req.nextUrl.searchParams.get("month") ?? String(new Date().getMonth() + 1));
  const year = parseInt(req.nextUrl.searchParams.get("year") ?? String(new Date().getFullYear()));

  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59, 999);

  const sessions = await prisma.workoutSession.findMany({
    where: {
      userId: userId!,
      date: { gte: startDate, lte: endDate },
    },
    include: {
      exerciseLogs: {
        include: { exercise: { select: { muscleGroup: true } } },
      },
    },
    orderBy: { date: "asc" },
  });

  const days = sessions.map((session) => {
    const muscleGroups = [
      ...new Set(session.exerciseLogs.map((l) => l.exercise.muscleGroup)),
    ];
    return {
      date: localDateString(session.date),
      muscleGroups,
      sessionId: session.id,
    };
  });

  return NextResponse.json(days);
}
