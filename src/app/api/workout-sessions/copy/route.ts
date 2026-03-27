import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function POST(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { fromSessionId, toSessionId } = await req.json();

  // Get source session exercises
  const sourceSession = await prisma.workoutSession.findFirst({
    where: { id: fromSessionId, userId: userId! },
    include: {
      exerciseLogs: {
        include: { exercise: true, sets: { orderBy: { setNumber: "asc" } } },
        orderBy: { order: "asc" },
      },
    },
  });

  if (!sourceSession) {
    return NextResponse.json({ error: "Source session not found" }, { status: 404 });
  }

  // Get or create target session (today)
  let targetSessionId = toSessionId;
  if (!targetSessionId) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endOfDay = new Date(today);
    endOfDay.setHours(23, 59, 59, 999);

    let session = await prisma.workoutSession.findFirst({
      where: { userId: userId!, date: { gte: today, lte: endOfDay } },
    });

    if (!session) {
      session = await prisma.workoutSession.create({
        data: { userId: userId! },
      });
    }
    targetSessionId = session.id;
  }

  // Get current max order in target session
  const maxOrder = await prisma.exerciseLog.findFirst({
    where: { sessionId: targetSessionId },
    orderBy: { order: "desc" },
    select: { order: true },
  });

  let order = (maxOrder?.order ?? -1) + 1;

  // Copy each exercise with planned (empty) sets
  for (const log of sourceSession.exerciseLogs) {
    const newLog = await prisma.exerciseLog.create({
      data: {
        sessionId: targetSessionId,
        exerciseId: log.exerciseId,
        order: order++,
      },
    });

    // Create empty planned sets matching the number from the source
    const setCount = log.sets.length || 1;
    for (let i = 0; i < setCount; i++) {
      await prisma.exerciseSet.create({
        data: {
          exerciseLogId: newLog.id,
          setNumber: i + 1,
          completed: false,
        },
      });
    }
  }

  // Return updated target session
  const result = await prisma.workoutSession.findFirst({
    where: { id: targetSessionId },
    include: {
      exerciseLogs: {
        include: { exercise: true, sets: { orderBy: { setNumber: "asc" } } },
        orderBy: { order: "asc" },
      },
    },
  });

  return NextResponse.json(result);
}
