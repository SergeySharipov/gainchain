import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { utcDateString } from "@/lib/date";
import { findWeightPRs } from "@/lib/strength";

const RECENT_PR_LIMIT = 5;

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

  const prs = findWeightPRs(
    sets.map((set) => ({
      exerciseId: set.exerciseLog.exercise.id,
      exerciseName: set.exerciseLog.exercise.name,
      weight: set.weight!,
      dateKey: utcDateString(set.exerciseLog.session.date),
    })),
  );

  const recent = prs
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .slice(0, RECENT_PR_LIMIT)
    .map(({ dateKey, ...pr }) => ({ ...pr, date: dateKey }));

  return NextResponse.json(recent);
}
