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

  // Fetch all gym days (used for grid, monthly counts, gaps)
  const allGymDays = await prisma.gymDay.findMany({
    where: { userId: userId! },
    orderBy: { date: "asc" },
  });

  // All-time dates for per-year grid
  const gymDayDates = allGymDays.map((gd) => utcDateString(gd.date));
  const { start: startOfThisMonth } = utcMonthRangeFromDate(new Date(), 0);
  const { start: startOfLastMonth, end: endOfLastMonth } = utcMonthRangeFromDate(
    new Date(),
    -1,
  );
  const todayKey = localDateString();

  const sessionsThisMonth = allGymDays.filter((gd) => gd.date >= startOfThisMonth).length;

  const sessionsLastMonth = allGymDays.filter((gd) => {
    return gd.date >= startOfLastMonth && gd.date <= endOfLastMonth;
  }).length;

  // Average gap between sessions (all time)
  let avgGapDays: number | null = null;
  if (allGymDays.length >= 2) {
    const dates = allGymDays.map((gd) => parseDateOnlyUTC(utcDateString(gd.date)).getTime());
    let totalGap = 0;
    for (let i = 1; i < dates.length; i++) {
      totalGap += (dates[i] - dates[i - 1]) / (1000 * 60 * 60 * 24);
    }
    avgGapDays = Math.round(totalGap / (dates.length - 1));
  }

  // Days since last session
  let daysSinceLast: number | null = null;
  if (allGymDays.length > 0) {
    const lastDateKey = utcDateString(allGymDays[allGymDays.length - 1].date);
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
