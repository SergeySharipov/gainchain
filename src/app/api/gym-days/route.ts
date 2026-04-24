import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { utcWeekRange } from "@/lib/date";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { start: startOfWeek, end: endOfWeek } = utcWeekRange();

  const gymDays = await prisma.gymDay.findMany({
    where: {
      userId: userId!,
      date: { gte: startOfWeek, lte: endOfWeek },
    },
    orderBy: { date: "asc" },
  });

  return NextResponse.json(gymDays);
}
