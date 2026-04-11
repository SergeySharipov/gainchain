import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  // Get all completed sets with exercise info, ordered by session date asc
  const sets = await prisma.exerciseSet.findMany({
    where: {
      completed: true,
      weight: { gt: 0 },
      exerciseLog: { session: { userId: userId! } },
    },
    include: {
      exerciseLog: {
        include: {
          exercise: { select: { id: true, name: true } },
          session: { select: { date: true } },
        },
      },
    },
    orderBy: { exerciseLog: { session: { date: "asc" } } },
  });

  // Track running max weight per exercise and collect PRs
  const runningMax: Record<string, number> = {};
  const prs: Array<{
    exerciseId: string;
    exerciseName: string;
    weight: number;
    previousWeight: number;
    date: string;
  }> = [];

  for (const set of sets) {
    const exerciseId = set.exerciseLog.exercise.id;
    const weight = set.weight!;
    const prev = runningMax[exerciseId] ?? 0;

    if (weight > prev) {
      runningMax[exerciseId] = weight;
      prs.push({
        exerciseId,
        exerciseName: set.exerciseLog.exercise.name,
        weight,
        previousWeight: prev,
        date: set.exerciseLog.session.date.toISOString(),
      });
    }
  }

  // Return the 5 most recent PRs
  const recent = prs.slice(-5).reverse();

  return NextResponse.json(recent);
}
