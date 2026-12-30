import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { parseDateOnlyUTC, requestToday, utcDateString } from "@/lib/date";
import { MUSCLE_PARTS, partsOfExercise, type MusclePart } from "@/lib/muscle-parts";
import type { MuscleGroup } from "@/types";

/** When each muscle part was last trained, up to today. A part that never was isn't in the list. */
export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  // Newest first and one row per exercise: its last time is all that counts.
  const logs = await prisma.exerciseLog.findMany({
    where: {
      session: { userId, date: { lte: parseDateOnlyUTC(requestToday(req)) } },
      exercise: { muscleGroup: { in: Object.keys(MUSCLE_PARTS) as MuscleGroup[] } },
      sets: { some: { completed: true } },
    },
    orderBy: { session: { date: "desc" } },
    distinct: ["exerciseId"],
    select: {
      exercise: { select: { name: true, muscleGroup: true } },
      session: { select: { date: true } },
    },
  });

  const lastDates = new Map<MusclePart, string>();
  for (const log of logs) {
    for (const part of partsOfExercise(log.exercise)) {
      if (!lastDates.has(part)) lastDates.set(part, utcDateString(log.session.date));
    }
  }

  return NextResponse.json([...lastDates].map(([part, lastDate]) => ({ part, lastDate })));
}
