import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const logs = await prisma.exerciseLog.findMany({
    where: { session: { userId: userId! } },
    include: {
      exercise: { select: { muscleGroup: true } },
      session: { select: { date: true } },
    },
  });

  const lastTrainedByMuscle: Record<string, Date> = {};
  for (const log of logs) {
    const mg = log.exercise.muscleGroup;
    const date = new Date(log.session.date);
    if (!lastTrainedByMuscle[mg] || date > lastTrainedByMuscle[mg]) {
      lastTrainedByMuscle[mg] = date;
    }
  }

  const now = new Date();
  const result = Object.entries(lastTrainedByMuscle).map(([muscleGroup, lastDate]) => {
    const daysSince = Math.floor((now.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
    return { muscleGroup, daysSince, lastDate: lastDate.toISOString() };
  });

  result.sort((a, b) => b.daysSince - a.daysSince);

  return NextResponse.json(result);
}
