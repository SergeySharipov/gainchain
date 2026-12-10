import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { gymDayWhere } from "@/lib/gym-day";
import {
  diffDateOnlyDays,
  requestToday,
  utcDateString,
} from "@/lib/date";

// How many recent gaps define the user's current training rhythm.
const RECENT_GAPS = 10;

export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const allSessions = await prisma.workoutSession.findMany({
    where: { userId: userId!, ...gymDayWhere },
    select: { date: true },
    orderBy: { date: "asc" },
  });

  const gymDayDates = allSessions.map((s) => utcDateString(s.date));
  const todayKey = requestToday(req);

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
    typicalGapDays,
    daysSinceLast,
    gymDayDates,
  });
}
