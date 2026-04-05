import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

/**
 * Verify the full ownership chain: session belongs to user,
 * and exerciseLog belongs to the session.
 */
async function verifyOwnership(
  userId: string,
  sessionId: string,
  exerciseLogId: string
) {
  const exerciseLog = await prisma.exerciseLog.findFirst({
    where: {
      id: exerciseLogId,
      sessionId,
      session: { userId },
    },
  });
  return exerciseLog;
}

// POST: Create a new set (completed if difficulty provided, planned otherwise)
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string; exerciseLogId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId, exerciseLogId } = await params;
  const { weight, reps, difficulty } = await req.json();

  const exerciseLog = await verifyOwnership(userId!, sessionId, exerciseLogId);
  if (!exerciseLog) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const maxSet = await prisma.exerciseSet.findFirst({
    where: { exerciseLogId },
    orderBy: { setNumber: "desc" },
    select: { setNumber: true },
  });

  const set = await prisma.exerciseSet.create({
    data: {
      exerciseLogId,
      setNumber: (maxSet?.setNumber ?? 0) + 1,
      weight,
      reps,
      difficulty: difficulty ?? null,
      completed: !!difficulty,
      timestamp: new Date(),
    },
  });
  return NextResponse.json(set, { status: 201 });
}

// PATCH: Edit an existing set
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string; exerciseLogId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId, exerciseLogId } = await params;
  const { setId, weight, reps, difficulty } = await req.json();

  const exerciseLog = await verifyOwnership(userId!, sessionId, exerciseLogId);
  if (!exerciseLog) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Verify the set belongs to this exercise log
  const existingSet = await prisma.exerciseSet.findFirst({
    where: { id: setId, exerciseLogId },
  });
  if (!existingSet) {
    return NextResponse.json({ error: "Set not found" }, { status: 404 });
  }

  const isCompleted = !!difficulty;

  const set = await prisma.exerciseSet.update({
    where: { id: setId },
    data: {
      weight,
      reps,
      difficulty: isCompleted ? difficulty : null,
      completed: isCompleted,
      timestamp: new Date(),
    },
  });
  return NextResponse.json(set);
}

// DELETE: Remove a specific set
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string; exerciseLogId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId, exerciseLogId } = await params;
  const { setId } = await req.json();

  const exerciseLog = await verifyOwnership(userId!, sessionId, exerciseLogId);
  if (!exerciseLog) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Verify the set belongs to this exercise log
  const existingSet = await prisma.exerciseSet.findFirst({
    where: { id: setId, exerciseLogId },
  });
  if (!existingSet) {
    return NextResponse.json({ error: "Set not found" }, { status: 404 });
  }

  await prisma.exerciseSet.delete({ where: { id: setId } });

  return NextResponse.json({ success: true });
}
