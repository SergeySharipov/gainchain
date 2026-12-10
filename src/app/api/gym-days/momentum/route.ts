import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { gymDayWhere } from "@/lib/gym-day";
import {
  diffDateOnlyDays,
  localDateString,
  utcDateString,
  utcMonthToDateRanges,
} from "@/lib/date";

// How many recent gaps define the user's current training rhythm.
const RECENT_GAPS = 10;

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const allSessions = await prisma.workoutSession.findMany({
    where: { userId: userId!, ...gymDayWhere },
    select: { date: true },
    orderBy: { date: "asc" },
  });

  const gymDayDates = allSessions.map((s) => utcDateString(s.date));
  const { thisMonth, lastMonth } = utcMonthToDateRanges();
  const todayKey = localDateString();

  // Month-to-date on both sides so early in the month isn't compared to a full month.
  const sessionsThisMonth = allSessions.filter(
    (s) => s.date >= thisMonth.start && s.date <= thisMonth.end,
  ).length;
  const sessionsLastMonth = allSessions.filter(
    (s) => s.date >= lastMonth.start && s.date <= lastMonth.end,
  ).length;

  // Median of the most recent gaps between distinct gym days, so an old layoff
  // or one long break doesn't skew the user's current rhythm.
  const dayKeys = [...new Set(allSessions.map((s) => utcDateString(s.date)))];
  const gaps: number[] = [];
  for (let i = 1; i < dayKeys.length; i++) {
    gaps.push(diffDateOnlyDays(dayKeys[i - 1], dayKeys[i]));
  }
  const recentGaps = gaps.slice(-RECENT_GAPS).sort((a, b) => a - b);
  let typicalGapDays: number | null = null;
  if (recentGaps.length > 0) {
    const mid = Math.floor(recentGaps.length / 2);
    const median =
      recentGaps.length % 2 === 1
        ? recentGaps[mid]
        : (recentGaps[mid - 1] + recentGaps[mid]) / 2;
    typicalGapDays = Math.round(median);
  }

  let daysSinceLast: number | null = null;
  if (allSessions.length > 0) {
    const lastDateKey = utcDateString(allSessions[allSessions.length - 1].date);
    daysSinceLast = diffDateOnlyDays(lastDateKey, todayKey);
  }

  return NextResponse.json({
    sessionsThisMonth,
    sessionsLastMonth,
    typicalGapDays,
    daysSinceLast,
    gymDayDates,
  });
}
