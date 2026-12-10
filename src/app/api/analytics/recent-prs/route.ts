import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { utcDateString } from "@/lib/date";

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

  // Heaviest weight per exercise per gym day. Sets are date-ordered, so each
  // exercise's days are inserted in ascending order.
  const dayMaxByExercise = new Map<
    string,
    { name: string; days: Map<string, { weight: number; date: string }> }
  >();
  for (const set of sets) {
    const { exercise, session } = set.exerciseLog;
    const dayKey = utcDateString(session.date);
    let entry = dayMaxByExercise.get(exercise.id);
    if (!entry) {
      entry = { name: exercise.name, days: new Map() };
      dayMaxByExercise.set(exercise.id, entry);
    }
    const day = entry.days.get(dayKey);
    if (!day || set.weight! > day.weight) {
      entry.days.set(dayKey, { weight: set.weight!, date: session.date.toISOString() });
    }
  }

  // A PR is a day whose top weight beats every earlier day. Warm-up ramps within
  // one session count once, and the first day an exercise is logged is only a
  // baseline, not a PR.
  const prs: Array<{
    exerciseId: string;
    exerciseName: string;
    weight: number;
    previousWeight: number;
    date: string;
  }> = [];
  for (const [exerciseId, { name, days }] of dayMaxByExercise) {
    let best: number | null = null;
    for (const { weight, date } of days.values()) {
      if (best !== null && weight > best) {
        prs.push({ exerciseId, exerciseName: name, weight, previousWeight: best, date });
      }
      if (best === null || weight > best) best = weight;
    }
  }

  prs.sort((a, b) => b.date.localeCompare(a.date));
  const recent = prs.slice(0, RECENT_PR_LIMIT);

  return NextResponse.json(recent);
}
