import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { retryOnUniqueViolation } from "@/lib/prisma-errors";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId } = await params;
  const { exerciseId, addTemplateSets } = await req.json();

  // Verify the session belongs to the user
  const session = await prisma.workoutSession.findFirst({
    where: { id: sessionId, userId: userId! },
  });
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const latestLogWithSets = await prisma.exerciseLog.findFirst({
    where: {
      exerciseId,
      session: {
        userId: userId!,
        date: { lt: session.date },
      },
      sets: { some: {} },
    },
    include: {
      sets: {
        orderBy: { setNumber: "asc" },
      },
    },
    orderBy: {
      session: { date: "desc" },
    },
  });

  const templateSets = latestLogWithSets?.sets ?? [];

  // Two adds at once can pick the same next order; the loser retries with a fresh one.
  const exerciseLog = await retryOnUniqueViolation(() => prisma.$transaction(async (tx) => {
    const maxOrder = await tx.exerciseLog.findFirst({
      where: { sessionId },
      orderBy: { order: "desc" },
      select: { order: true },
    });

    const createdExerciseLog = await tx.exerciseLog.create({
      data: {
        sessionId,
        exerciseId,
        order: (maxOrder?.order ?? -1) + 1,
      },
    });

    if (addTemplateSets && templateSets.length > 0) {
      await tx.exerciseSet.createMany({
        data: templateSets.map((set, index) => ({
          exerciseLogId: createdExerciseLog.id,
          setNumber: index + 1,
          weight: set.weight,
          reps: set.reps,
          difficulty: null,
          completed: false,
          timestamp: new Date(),
        })),
      });
    }

    return tx.exerciseLog.findUniqueOrThrow({
      where: { id: createdExerciseLog.id },
      include: {
        exercise: true,
        sets: { orderBy: { setNumber: "asc" } },
      },
    });
  }));

  return NextResponse.json(exerciseLog, { status: 201 });
}

// Reorder exercise logs within a session
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId } = await params;
  const { orderedIds } = await req.json() as { orderedIds: string[] };

  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return NextResponse.json({ error: "orderedIds is required" }, { status: 400 });
  }

  const session = await prisma.workoutSession.findFirst({
    where: { id: sessionId, userId: userId! },
  });
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  // Every id must be a distinct exercise log in this session, so the session
  // check above can't be used to reorder another user's logs.
  const uniqueIds = new Set(orderedIds);
  const ownedCount =
    uniqueIds.size === orderedIds.length && orderedIds.every((id) => typeof id === "string")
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
