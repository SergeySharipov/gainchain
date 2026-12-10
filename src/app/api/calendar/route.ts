import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { requestToday, utcDateString } from "@/lib/date";

export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const monthParam = req.nextUrl.searchParams.get("month");
  const yearParam = req.nextUrl.searchParams.get("year");

  const [todayYear, todayMonth] = requestToday(req).split("-").map(Number);
  const month = monthParam ? parseInt(monthParam, 10) : todayMonth;
  const year = yearParam ? parseInt(yearParam, 10) : todayYear;

  if (isNaN(month) || isNaN(year) || month < 1 || month > 12 || year < 2000 || year > 2100) {
    return NextResponse.json(
      { error: "Invalid month or year" },
      { status: 400 }
    );
  }

  const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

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
      date: utcDateString(session.date),
      muscleGroups,
      sessionId: session.id,
      attended: session.attended,
    };
  });

  return NextResponse.json(days);
}
