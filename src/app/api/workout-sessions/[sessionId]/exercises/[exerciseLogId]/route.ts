import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { parseBody, recordId } from "@/lib/request-body";

const editLogSchema = z
  .object({
    newExerciseId: recordId.optional(),
    keepSets: z.boolean().optional(),
    // Longer notes are cut to fit below rather than refused.
    notes: z.string().nullable().optional(),
  })
  .refine((body) => body.newExerciseId !== undefined || body.notes !== undefined, {
    message: "newExerciseId or notes is required",
  });

// Replace exercise in a session (swap to a different exercise, keep position)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string; exerciseLogId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId, exerciseLogId } = await params;
  const { data: body, error: invalid } = await parseBody(req, editLogSchema);
  if (invalid) return invalid;
  const { newExerciseId } = body;

  // Verify session belongs to user
  const session = await prisma.workoutSession.findFirst({
    where: { id: sessionId, userId: userId! },
  });
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  // Verify exerciseLog belongs to session
  const exerciseLog = await prisma.exerciseLog.findFirst({
    where: { id: exerciseLogId, sessionId },
  });
  if (!exerciseLog) {
    return NextResponse.json(
      { error: "Exercise not found in this session" },
      { status: 404 }
    );
  }

  // Notes-only update: save the per-day note, leave sets alone
  if (!newExerciseId) {
    const trimmed = body.notes?.trim().slice(0, 1000);
    const updated = await prisma.exerciseLog.update({
      where: { id: exerciseLogId },
      data: { notes: trimmed ? trimmed : null },
      include: { exercise: true, sets: true },
    });
    return NextResponse.json(updated);
  }

  if (!(await prisma.exercise.findUnique({ where: { id: newExerciseId }, select: { id: true } }))) {
    return NextResponse.json({ error: "Unknown exercise" }, { status: 400 });
  }

  // Swap the exercise; unless keepSets is set, the old sets are dropped with it
  const keepSets = body.keepSets === true;

  // Like adding an exercise, a swap that drops the old sets preloads the new
  // exercise's sets from the last time it was done.
  const lastLog = keepSets
    ? null
    : await prisma.exerciseLog.findFirst({
        where: {
          exerciseId: newExerciseId,
          session: { userId: userId!, date: { lt: session.date } },
          sets: { some: {} },
        },
        include: { sets: { orderBy: { setNumber: "asc" } } },
        orderBy: { session: { date: "desc" } },
      });
  const templateSets = lastLog?.sets ?? [];

  const updated = await prisma.$transaction(async (tx) => {
    if (!keepSets) {
      await tx.exerciseSet.deleteMany({ where: { exerciseLogId } });
      if (templateSets.length > 0) {
        await tx.exerciseSet.createMany({
          data: templateSets.map((set, index) => ({
            exerciseLogId,
            setNumber: index + 1,
            weight: set.weight,
            reps: set.reps,
            difficulty: null,
            completed: false,
            timestamp: new Date(),
          })),
        });
      }
    }
    return tx.exerciseLog.update({
      where: { id: exerciseLogId },
      data: { exerciseId: newExerciseId },
      include: { exercise: true, sets: { orderBy: { setNumber: "asc" } } },
    });
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string; exerciseLogId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId, exerciseLogId } = await params;

  // Verify the session belongs to the user
  const session = await prisma.workoutSession.findFirst({
    where: { id: sessionId, userId: userId! },
  });
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  // Verify the exercise log belongs to this session
  const exerciseLog = await prisma.exerciseLog.findFirst({
    where: { id: exerciseLogId, sessionId },
  });
  if (!exerciseLog) {
    return NextResponse.json(
      { error: "Exercise not found in this session" },
      { status: 404 }
    );
  }

  await prisma.exerciseLog.delete({
    where: { id: exerciseLogId },
  });

  return NextResponse.json({ success: true });
}
