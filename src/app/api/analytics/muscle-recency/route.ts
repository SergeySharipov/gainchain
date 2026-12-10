import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { diffDateOnlyDays, requestToday, utcDateString } from "@/lib/date";

export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const logs = await prisma.exerciseLog.findMany({
    where: { session: { userId: userId! }, sets: { some: { completed: true } } },
    include: {
      exercise: { select: { muscleGroup: true } },
      session: { select: { date: true } },
    },
  });

  const lastTrainedByMuscle: Record<string, Date> = {};
  for (const log of logs) {
    const mg = log.exercise.muscleGroup;
    const date = log.session.date;
    if (!lastTrainedByMuscle[mg] || date > lastTrainedByMuscle[mg]) {
      lastTrainedByMuscle[mg] = date;
    }
  }

  const today = requestToday(req);
  const result = Object.entries(lastTrainedByMuscle).map(([muscleGroup, lastDate]) => {
    const lastDateKey = utcDateString(lastDate);
    const daysSince = diffDateOnlyDays(lastDateKey, today);
    return { muscleGroup, daysSince, lastDate: lastDateKey };
  });

  result.sort((a, b) => b.daysSince - a.daysSince);

  return NextResponse.json(result);
}
