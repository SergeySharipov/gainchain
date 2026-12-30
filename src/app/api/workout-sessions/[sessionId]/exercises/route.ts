import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { retryOnUniqueViolation } from "@/lib/prisma-errors";
import { parseBody, recordId } from "@/lib/request-body";

/** Well past any real workout, low enough to keep one request's work bounded. */
const MAX_EXERCISES_PER_ADD = 50;

const addTemplateSets = z.boolean().optional();
const addExercisesSchema = z.union([
  z.object({ exerciseIds: z.array(recordId).min(1).max(MAX_EXERCISES_PER_ADD), addTemplateSets }),
  z.object({ exerciseId: recordId, addTemplateSets }),
]);

const reorderSchema = z.object({ orderedIds: z.array(recordId).min(1) });

// Add one exercise (`exerciseId`, answers with its log) or several at once
// (`exerciseIds`, answers with their logs in order). A list is saved whole or
// not at all, so a failed add can be retried without doubling part of it.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId } = await params;
  const { data, error: invalid } = await parseBody(req, addExercisesSchema);
  if (invalid) return invalid;
  const exerciseIds = "exerciseIds" in data ? data.exerciseIds : [data.exerciseId];
  const uniqueIds = [...new Set(exerciseIds)];

  // Verify the session belongs to the user
  const session = await prisma.workoutSession.findFirst({
    where: { id: sessionId, userId },
  });
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
  if ((await prisma.exercise.count({ where: { id: { in: uniqueIds } } })) !== uniqueIds.length) {
    return NextResponse.json({ error: "Unknown exercise" }, { status: 400 });
  }

  // Each exercise's sets from the last earlier session that had any.
  const templates = new Map(
    await Promise.all(
      (data.addTemplateSets ? uniqueIds : []).map(async (exerciseId) => {
        const latestLog = await prisma.exerciseLog.findFirst({
          where: {
            exerciseId,
            session: { userId, date: { lt: session.date } },
            sets: { some: {} },
          },
          include: { sets: { orderBy: { setNumber: "asc" } } },
          orderBy: { session: { date: "desc" } },
        });
        return [exerciseId, latestLog?.sets ?? []] as const;
      }),
    ),
  );

  // Two adds at once can pick the same next order; the loser retries with a fresh one.
  const exerciseLogs = await retryOnUniqueViolation(() => prisma.$transaction(async (tx) => {
    const maxOrder = await tx.exerciseLog.findFirst({
      where: { sessionId },
      orderBy: { order: "desc" },
      select: { order: true },
    });
    const firstOrder = (maxOrder?.order ?? -1) + 1;

    const created = await tx.exerciseLog.createManyAndReturn({
      data: exerciseIds.map((exerciseId, index) => ({
        sessionId,
        exerciseId,
        order: firstOrder + index,
      })),
      select: { id: true, exerciseId: true },
    });

    const plannedSets = created.flatMap((log) =>
      (templates.get(log.exerciseId) ?? []).map((set, index) => ({
        exerciseLogId: log.id,
        setNumber: index + 1,
        weight: set.weight,
        reps: set.reps,
        difficulty: null,
        completed: false,
        timestamp: new Date(),
      })),
    );
    if (plannedSets.length > 0) await tx.exerciseSet.createMany({ data: plannedSets });

    return tx.exerciseLog.findMany({
      where: { id: { in: created.map((log) => log.id) } },
      include: {
        exercise: true,
        sets: { orderBy: { setNumber: "asc" } },
      },
      orderBy: { order: "asc" },
    });
  }));

  return NextResponse.json("exerciseIds" in data ? exerciseLogs : exerciseLogs[0], { status: 201 });
}

// Reorder exercise logs within a session
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId } = await params;
  const { data, error: invalid } = await parseBody(req, reorderSchema);
  if (invalid) return invalid;
  const { orderedIds } = data;

  const session = await prisma.workoutSession.findFirst({
    where: { id: sessionId, userId },
  });
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  // Every id must be a distinct exercise log in this session, so the session
  // check above can't be used to reorder another user's logs.
  const uniqueIds = new Set(orderedIds);
  const ownedCount =
    uniqueIds.size === orderedIds.length
      ? await prisma.exerciseLog.count({ where: { id: { in: orderedIds }, sessionId } })
      : -1;
  if (ownedCount !== orderedIds.length) {
    return NextResponse.json(
      { error: "orderedIds must be distinct exercises in this session" },
      { status: 400 },
    );
  }

  // An overlapping reorder or add can collide on an order value; retry it.
  await retryOnUniqueViolation(() => prisma.$transaction(async (tx) => {
    // First set all to negative temp values to avoid unique constraint conflicts
    for (let i = 0; i < orderedIds.length; i++) {
      await tx.exerciseLog.update({
        where: { id: orderedIds[i] },
        data: { order: -(i + 1) },
      });
    }
    // Then set final values
    for (let i = 0; i < orderedIds.length; i++) {
      await tx.exerciseLog.update({
        where: { id: orderedIds[i] },
        data: { order: i },
      });
    }
  }));

  return NextResponse.json({ success: true });
}
