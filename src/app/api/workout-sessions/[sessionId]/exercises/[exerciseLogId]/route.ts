import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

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
