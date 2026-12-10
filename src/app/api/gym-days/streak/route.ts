import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { gymDayWhere } from "@/lib/gym-day";
import { requestToday, utcDateString } from "@/lib/date";
import {
  finishedWeeks,
  goalForWeekFrom,
  isWeeklyTarget,
  pauseStatus,
  weeksOnGoal,
  weekStartOf,
  weekStreak,
} from "@/lib/habit";
import { levelFromXp, totalXp } from "@/lib/level";
import { weekGymDays } from "@/lib/today";

export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const today = requestToday(req);
  // All history: levels count every gym day (about 150 a year, so cheap to redo).
  const [sessions, user, goalChanges] = await Promise.all([
    prisma.workoutSession.findMany({
      where: { userId: userId!, ...gymDayWhere },
      select: { date: true },
      orderBy: { date: "asc" },
    }),
    prisma.user.findUnique({ where: { id: userId! }, select: { settings: true } }),
    prisma.weeklyGoalChange.findMany({
      where: { userId: userId! },
      select: { effectiveWeek: true, target: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const gymDayDates = sessions.map((s) => utcDateString(s.date));
  const saved = (user?.settings as { weeklyTarget?: unknown } | null)?.weeklyTarget;
  const goalForWeek = goalForWeekFrom(
    goalChanges.map((c) => ({ effectiveWeek: utcDateString(c.effectiveWeek), target: c.target })),
    isWeeklyTarget(saved) ? saved : null,
  );

  const weekDays = weekGymDays(gymDayDates, today);
  const daysThisWeek = weekDays.filter(Boolean).length;
  // A goal changed this week only counts from next Sunday.
  const weeklyGoal = goalForWeek(weekStartOf(today));
  const xp = totalXp(gymDayDates, goalForWeek, today);

  return NextResponse.json({
    weekDays,
    daysThisWeek,
    weeklyGoal,
    currentStreak: weekStreak(gymDayDates, today, goalForWeek),
    meetsWeeklyGoal: weeklyGoal != null && daysThisWeek >= weeklyGoal,
    gymDaysCount: gymDayDates.length,
    weeksOnGoal: weeksOnGoal(gymDayDates, today, goalForWeek),
    xp,
    ...levelFromXp(xp),
    ...pauseStatus(finishedWeeks(gymDayDates, today, goalForWeek), today),
  });
}
