import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

// GET: Weight PRs set in this session, compared with all earlier sessions.
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId } = await params;

  const session = await prisma.workoutSession.findFirst({
    where: { id: sessionId, userId: userId! },
    include: {
      exerciseLogs: {
        include: {
          exercise: { select: { id: true, name: true } },
          sets: { where: { completed: true, weight: { gt: 0 } } },
        },
      },
    },
  });
  if (!session) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const currentMax = new Map<string, { name: string; weight: number }>();
  for (const log of session.exerciseLogs) {
    for (const set of log.sets) {
      const weight = set.weight ?? 0;
      const best = currentMax.get(log.exercise.id);
      if (!best || weight > best.weight) {
        currentMax.set(log.exercise.id, { name: log.exercise.name, weight });
      }
    }
  }
  if (currentMax.size === 0) return NextResponse.json({ prs: [] });

  const earlier = await prisma.exerciseSet.findMany({
    where: {
      completed: true,
      weight: { gt: 0 },
      exerciseLog: {
        exerciseId: { in: [...currentMax.keys()] },
        session: { userId: userId!, date: { lt: session.date } },
      },
    },
    select: { weight: true, exerciseLog: { select: { exerciseId: true } } },
  });
  const previousMax = new Map<string, number>();
  for (const set of earlier) {
    const id = set.exerciseLog.exerciseId;
    previousMax.set(id, Math.max(previousMax.get(id) ?? 0, set.weight ?? 0));
  }

  // A first-ever performance has nothing to beat, so it isn't a PR.
  const prs = [...currentMax.entries()]
    .map(([exerciseId, { name, weight }]) => ({
      exerciseId,
      exerciseName: name,
      weight,
      previousWeight: previousMax.get(exerciseId) ?? 0,
    }))
    .filter((pr) => pr.previousWeight > 0 && pr.weight > pr.previousWeight);

  return NextResponse.json({ prs });
}
