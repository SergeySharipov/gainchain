import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { STREAK } from "@/constants";
import { gymDayWhere } from "@/lib/gym-day";
import { parseDateOnlyUTC, requestToday, utcDateString, utcWeekRange } from "@/lib/date";

export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { start: startOfWeek } = utcWeekRange(requestToday(req));
  const sixtyDaysAgo = new Date(startOfWeek);
  sixtyDaysAgo.setUTCDate(sixtyDaysAgo.getUTCDate() - STREAK.LOOKBACK_DAYS);

  const sessions = await prisma.workoutSession.findMany({
    where: {
      userId: userId!,
      date: { gte: sixtyDaysAgo },
      ...gymDayWhere,
    },
    select: { date: true },
    orderBy: { date: "desc" },
  });

  const weekDays: boolean[] = Array(7).fill(false);
  sessions.forEach((s) => {
    const d = parseDateOnlyUTC(utcDateString(s.date));
    const diff = Math.floor(
      (d.getTime() - startOfWeek.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diff >= 0 && diff < 7) {
      weekDays[diff] = true;
    }
  });

  const daysThisWeek = weekDays.filter(Boolean).length;

  let currentStreak = 0;
  const sessionDates = sessions.map((s) => parseDateOnlyUTC(utcDateString(s.date)));

  for (let weekOffset = 0; weekOffset < STREAK.MAX_WEEKS; weekOffset++) {
    const weekStart = new Date(startOfWeek);
    weekStart.setUTCDate(weekStart.getUTCDate() - weekOffset * 7);
    const weekEnd = new Date(weekStart);
    weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);

    const daysInWeek = sessionDates.filter(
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
    gymDaysCount: sessions.length,
  });
}
