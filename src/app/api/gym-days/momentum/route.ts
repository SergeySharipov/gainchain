import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const now = new Date();

  // Fetch all gym days (used for grid, monthly counts, gaps)
  const allGymDays = await prisma.gymDay.findMany({
    where: { userId: userId! },
    orderBy: { date: "asc" },
  });

  // All-time dates for per-year grid
  const gymDayDates = allGymDays.map(
    (gd) => new Date(gd.date).toISOString().split("T")[0]
  );

  // Monthly counts
  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

  const sessionsThisMonth = allGymDays.filter(
    (gd) => new Date(gd.date) >= startOfThisMonth
  ).length;

  const sessionsLastMonth = allGymDays.filter((gd) => {
    const d = new Date(gd.date);
    return d >= startOfLastMonth && d <= endOfLastMonth;
  }).length;

  // Average gap between sessions (all time)
  let avgGapDays: number | null = null;
  if (allGymDays.length >= 2) {
    const dates = allGymDays.map((gd) => new Date(gd.date).getTime());
    let totalGap = 0;
    for (let i = 1; i < dates.length; i++) {
      totalGap += (dates[i] - dates[i - 1]) / (1000 * 60 * 60 * 24);
    }
    avgGapDays = Math.round(totalGap / (dates.length - 1));
  }

  // Days since last session
  let daysSinceLast: number | null = null;
  if (allGymDays.length > 0) {
    const lastDate = new Date(allGymDays[allGymDays.length - 1].date);
    daysSinceLast = Math.floor((now.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
  }

  return NextResponse.json({
    sessionsThisMonth,
    sessionsLastMonth,
    avgGapDays,
    daysSinceLast,
    gymDayDates,
  });
}
