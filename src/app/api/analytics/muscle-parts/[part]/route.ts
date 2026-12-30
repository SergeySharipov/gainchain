import { NextRequest, NextResponse } from "next/server";
import { ANALYTICS } from "@/constants";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { parseDateOnlyUTC, requestToday, utcDateString } from "@/lib/date";
import { exerciseNamesForPart, groupOfPart, isMusclePart } from "@/lib/muscle-parts";

/** The latest days a muscle part was trained, newest first, with what trained it. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ part: string }> }) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { part } = await params;
  if (!isMusclePart(part)) {
    return NextResponse.json({ error: "Unknown muscle part" }, { status: 404 });
  }

  const trainedPart = {
    exercise: { muscleGroup: groupOfPart(part), name: { in: exerciseNamesForPart(part) } },
    sets: { some: { completed: true } },
  };
  const sessions = await prisma.workoutSession.findMany({
    where: {
      userId,
      date: { lte: parseDateOnlyUTC(requestToday(req)) },
      exerciseLogs: { some: trainedPart },
    },
    orderBy: { date: "desc" },
    take: ANALYTICS.PART_HISTORY_DAYS,
    select: {
      date: true,
      exerciseLogs: {
        where: trainedPart,
        orderBy: { order: "asc" },
        select: {
          id: true,
          exercise: { select: { name: true } },
          _count: { select: { sets: { where: { completed: true } } } },
        },
      },
    },
  });

  return NextResponse.json(
    sessions.map((session) => ({
      date: utcDateString(session.date),
      exercises: session.exerciseLogs.map((log) => ({
        id: log.id,
        name: log.exercise.name,
        sets: log._count.sets,
      })),
    })),
  );
}
