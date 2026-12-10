import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { requestToday, utcWeekRange } from "@/lib/date";
import { gymDayWhere } from "@/lib/gym-day";

export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { start: startOfWeek, end: endOfWeek } = utcWeekRange(requestToday(req));

  const sessions = await prisma.workoutSession.findMany({
    where: {
      userId: userId!,
      date: { gte: startOfWeek, lte: endOfWeek },
      ...gymDayWhere,
    },
    select: { date: true },
    orderBy: { date: "asc" },
  });

  return NextResponse.json(sessions);
}
