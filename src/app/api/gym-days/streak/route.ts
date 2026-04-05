import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { STREAK } from "@/constants";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const now = new Date();

  // Get all gym days in the last STREAK.LOOKBACK_DAYS for streak calculation
  const sixtyDaysAgo = new Date(now);
  sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - STREAK.LOOKBACK_DAYS);

  const gymDays = await prisma.gymDay.findMany({
    where: {
      userId: userId!,
      date: { gte: sixtyDaysAgo },
    },
    orderBy: { date: "desc" },
  });

  // Calculate current week (Sun-Sat)
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  startOfWeek.setHours(0, 0, 0, 0);

  const weekDays: boolean[] = Array(7).fill(false);
  gymDays.forEach((gd) => {
    const d = new Date(gd.date);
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
  const gymDayDates = gymDays.map((gd) => new Date(gd.date));

  for (let weekOffset = 0; weekOffset < STREAK.MAX_WEEKS; weekOffset++) {
    const weekStart = new Date(startOfWeek);
    weekStart.setDate(weekStart.getDate() - weekOffset * 7);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);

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
