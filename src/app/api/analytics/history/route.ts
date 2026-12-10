import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { ANALYTICS } from "@/constants";
import { invalidInput, recordId } from "@/lib/request-body";

const historyQuery = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(ANALYTICS.HISTORY_MAX_LIMIT)
    .default(ANALYTICS.HISTORY_DEFAULT_LIMIT),
  cursor: recordId.optional(),
});

export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const query = historyQuery.safeParse({
    limit: req.nextUrl.searchParams.get("limit") ?? undefined,
    cursor: req.nextUrl.searchParams.get("cursor") ?? undefined,
  });
  if (!query.success) return invalidInput(query.error);
  const { limit, cursor } = query.data;

  const sessions = await prisma.workoutSession.findMany({
    where: { userId: userId! },
    include: {
      exerciseLogs: {
        include: {
          exercise: true,
          sets: true,
        },
      },
    },
    orderBy: { date: "desc" },
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const hasMore = sessions.length > limit;
  const items = hasMore ? sessions.slice(0, limit) : sessions;

  const history = items.map((session) => {
    const exerciseCount = session.exerciseLogs.length;
    const setCount = session.exerciseLogs.reduce(
      (acc, log) => acc + log.sets.filter((s) => s.completed).length,
      0
    );
    const totalVolume = session.exerciseLogs.reduce(
      (acc, log) =>
        acc + log.sets.filter((s) => s.completed).reduce((s, set) => s + (set.weight ?? 0) * (set.reps ?? 0), 0),
      0
    );
    const muscleGroups = [
      ...new Set(session.exerciseLogs.map((l) => l.exercise.muscleGroup)),
    ];

    return {
      id: session.id,
      date: session.date,
      duration: session.duration,
      exerciseCount,
      setCount,
      totalVolume: Math.round(totalVolume),
      muscleGroups,
    };
  });

  return NextResponse.json({
    items: history,
    nextCursor: hasMore ? items[items.length - 1].id : null,
  });
}
