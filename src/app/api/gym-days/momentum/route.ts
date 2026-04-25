import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import {
  diffDateOnlyDays,
  localDateString,
  parseDateOnlyUTC,
  utcDateString,
  utcMonthRangeFromDate,
} from "@/lib/date";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const allSessions = await prisma.workoutSession.findMany({
    where: { userId: userId!, exerciseLogs: { some: { sets: { some: { completed: true } } } } },
    select: { date: true },
    orderBy: { date: "asc" },
  });

  const gymDayDates = allSessions.map((s) => utcDateString(s.date));
  const { start: startOfThisMonth } = utcMonthRangeFromDate(new Date(), 0);
  const { start: startOfLastMonth, end: endOfLastMonth } = utcMonthRangeFromDate(
    new Date(),
    -1,
  );
  const todayKey = localDateString();

  const sessionsThisMonth = allSessions.filter((s) => s.date >= startOfThisMonth).length;

  const sessionsLastMonth = allSessions.filter((s) => {
    return s.date >= startOfLastMonth && s.date <= endOfLastMonth;
  }).length;

  let avgGapDays: number | null = null;
  if (allSessions.length >= 2) {
    const dates = allSessions.map((s) => parseDateOnlyUTC(utcDateString(s.date)).getTime());
    let totalGap = 0;
    for (let i = 1; i < dates.length; i++) {
      totalGap += (dates[i] - dates[i - 1]) / (1000 * 60 * 60 * 24);
    }
    avgGapDays = Math.round(totalGap / (dates.length - 1));
  }

  let daysSinceLast: number | null = null;
  if (allSessions.length > 0) {
    const lastDateKey = utcDateString(allSessions[allSessions.length - 1].date);
    daysSinceLast = diffDateOnlyDays(lastDateKey, todayKey);
  }

  return NextResponse.json({
    sessionsThisMonth,
    sessionsLastMonth,
    avgGapDays,
    daysSinceLast,
    gymDayDates,
  });
}
