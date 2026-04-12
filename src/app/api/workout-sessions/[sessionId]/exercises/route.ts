import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId } = await params;
  const { exerciseId } = await req.json();

  // Verify the session belongs to the user
  const session = await prisma.workoutSession.findFirst({
    where: { id: sessionId, userId: userId! },
  });
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const maxOrder = await prisma.exerciseLog.findFirst({
    where: { sessionId },
    orderBy: { order: "desc" },
    select: { order: true },
  });

  const exerciseLog = await prisma.exerciseLog.create({
    data: {
      sessionId,
      exerciseId,
      order: (maxOrder?.order ?? -1) + 1,
    },
    include: {
      exercise: true,
      sets: true,
    },
  });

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

  await prisma.$transaction(async (tx) => {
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
  });

  return NextResponse.json({ success: true });
}
