import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { STREAK } from "@/constants";
import { parseDateOnlyUTC, utcDateString, utcWeekRange } from "@/lib/date";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  // Get all gym days in the last STREAK.LOOKBACK_DAYS for streak calculation
  const { start: startOfWeek } = utcWeekRange();
  const sixtyDaysAgo = new Date(startOfWeek);
  sixtyDaysAgo.setUTCDate(sixtyDaysAgo.getUTCDate() - STREAK.LOOKBACK_DAYS);

  const gymDays = await prisma.gymDay.findMany({
    where: {
      userId: userId!,
      date: { gte: sixtyDaysAgo },
    },
    orderBy: { date: "desc" },
  });

  const weekDays: boolean[] = Array(7).fill(false);
  gymDays.forEach((gd) => {
    const d = parseDateOnlyUTC(utcDateString(gd.date));
    const diff = Math.floor(
      (d.getTime() - startOfWeek.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diff >= 0 && diff < 7) {
      weekDays[diff] = true;
    }
  });

  const daysThisWeek = weekDays.filter(Boolean).length;

  // Calculate streak (consecutive weeks with 3+ gym days)
  let currentStreak = 0;
  const gymDayDates = gymDays.map((gd) => parseDateOnlyUTC(utcDateString(gd.date)));

  for (let weekOffset = 0; weekOffset < STREAK.MAX_WEEKS; weekOffset++) {
    const weekStart = new Date(startOfWeek);
    weekStart.setUTCDate(weekStart.getUTCDate() - weekOffset * 7);
    const weekEnd = new Date(weekStart);
    weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);

    const daysInWeek = gymDayDates.filter(
      (d) => d >= weekStart && d <= weekEnd
    ).length;

    if (daysInWeek >= STREAK.WEEKLY_GOAL) {
      currentStreak++;
    } else if (weekOffset > 0) {
      break;
    }
  }

  return NextResponse.json({
    weekDays,
    daysThisWeek,
    currentStreak,
    meetsWeeklyGoal: daysThisWeek >= STREAK.WEEKLY_GOAL,
    gymDaysCount: gymDays.length,
  });
}
