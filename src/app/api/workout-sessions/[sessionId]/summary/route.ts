import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { utcDateString } from "@/lib/date";
import { findPRs } from "@/lib/strength";

// GET: PRs set in this session (a heavier weight, or more reps at a weight),
// compared with all earlier sessions.
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId } = await params;

  const session = await prisma.workoutSession.findFirst({
    where: { id: sessionId, userId: userId! },
    select: {
      date: true,
      exerciseLogs: {
        select: {
          exercise: { select: { id: true, isTimeBased: true } },
          sets: { where: { completed: true }, select: { id: true } },
        },
      },
    },
  });
  if (!session) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const done = session.exerciseLogs.filter((log) => log.sets.length > 0);
  if (done.length === 0) return NextResponse.json({ prs: [] });
  const timeBased = new Map(done.map((log) => [log.exercise.id, log.exercise.isTimeBased]));

  const sets = await prisma.exerciseSet.findMany({
    where: {
      completed: true,
      exerciseLog: {
        exerciseId: { in: [...timeBased.keys()] },
        session: { userId: userId!, date: { lte: session.date } },
      },
    },
    select: {
      weight: true,
      reps: true,
      exerciseLog: {
        select: {
          exercise: { select: { id: true, name: true } },
          session: { select: { date: true } },
        },
      },
    },
    orderBy: { exerciseLog: { session: { date: "asc" } } },
  });

  const today = utcDateString(session.date);
  const prs = findPRs(
    sets.map((set) => ({
      exerciseId: set.exerciseLog.exercise.id,
      exerciseName: set.exerciseLog.exercise.name,
      weight: set.weight ?? 0,
      reps: set.reps ?? 0,
      dateKey: utcDateString(set.exerciseLog.session.date),
    })),
  )
    .filter((pr) => pr.dateKey === today)
    .map((pr) =>
      pr.kind === "weight"
        ? {
            kind: pr.kind,
            exerciseId: pr.exerciseId,
            exerciseName: pr.exerciseName,
            weight: pr.weight,
            previousWeight: pr.previousWeight,
          }
        : {
            kind: pr.kind,
            exerciseId: pr.exerciseId,
            exerciseName: pr.exerciseName,
            weight: pr.weight,
            reps: pr.reps,
            previousReps: pr.previousReps,
            isTimeBased: timeBased.get(pr.exerciseId) ?? false,
          },
    );

  return NextResponse.json({ prs });
}
