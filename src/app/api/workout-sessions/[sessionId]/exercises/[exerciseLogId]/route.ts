import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

// Replace exercise in a session (swap to a different exercise, keep position)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string; exerciseLogId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId, exerciseLogId } = await params;
  const body = await req.json().catch(() => ({}));
  const { newExerciseId } = body;
  const hasNotes = "notes" in body;

  if (!newExerciseId && !hasNotes) {
    return NextResponse.json(
      { error: "newExerciseId or notes is required" },
      { status: 400 }
    );
  }
  if (hasNotes && body.notes !== null && typeof body.notes !== "string") {
    return NextResponse.json({ error: "notes must be a string" }, { status: 400 });
  }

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
    const trimmed = (body.notes as string | null)?.trim().slice(0, 1000);
    const updated = await prisma.exerciseLog.update({
      where: { id: exerciseLogId },
      data: { notes: trimmed ? trimmed : null },
      include: { exercise: true, sets: true },
    });
    return NextResponse.json(updated);
  }

  // Swap the exercise; unless keepSets is set, the old sets are dropped with it
  const keepSets = body.keepSets === true;
  const updated = await prisma.$transaction(async (tx) => {
    if (!keepSets) {
      await tx.exerciseSet.deleteMany({ where: { exerciseLogId } });
    }
    return tx.exerciseLog.update({
      where: { id: exerciseLogId },
      data: { exerciseId: newExerciseId },
      include: { exercise: true, sets: true },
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
