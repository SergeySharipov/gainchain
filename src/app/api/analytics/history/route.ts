import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { ANALYTICS } from "@/constants";

export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const limit = parseInt(req.nextUrl.searchParams.get("limit") ?? String(ANALYTICS.HISTORY_DEFAULT_LIMIT));
  const cursor = req.nextUrl.searchParams.get("cursor");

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
