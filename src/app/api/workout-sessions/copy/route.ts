import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { retryOnUniqueViolation } from "@/lib/prisma-errors";
import { parseDateOnlyUTC, requestToday } from "@/lib/date";
import { parseBody, recordId } from "@/lib/request-body";

const copySchema = z.object({ fromSessionId: recordId, toSessionId: recordId });

export async function POST(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { data, error: invalid } = await parseBody(req, copySchema);
  if (invalid) return invalid;
  const { fromSessionId, toSessionId } = data;

  // Get source session exercises (verified ownership)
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
    return NextResponse.json(
      { error: "Source session not found" },
      { status: 404 }
    );
  }

  // If a target session ID is provided, verify it belongs to the user
  if (toSessionId) {
    const targetSession = await prisma.workoutSession.findFirst({
      where: { id: toSessionId, userId: userId! },
    });
    if (!targetSession) {
      return NextResponse.json(
        { error: "Target session not found" },
        { status: 404 }
      );
    }
  }

  // Run the entire copy inside a transaction. It appends at the next free
  // order, so an overlapping add can collide on it; retry the whole copy.
  const result = await retryOnUniqueViolation(() => prisma.$transaction(async (tx) => {
    // Get or create target session (today)
    let targetSessionId = toSessionId;
    if (!targetSessionId) {
      const todayKey = requestToday(req);
      const targetDate = parseDateOnlyUTC(todayKey);

      const session = await tx.workoutSession.upsert({
        where: { userId_date: { userId: userId!, date: targetDate } },
        update: {},
        create: { userId: userId!, date: targetDate },
      });
      targetSessionId = session.id;
    }

    // Get current max order in target session
    const maxOrder = await tx.exerciseLog.findFirst({
      where: { sessionId: targetSessionId },
      orderBy: { order: "desc" },
      select: { order: true },
    });

    let order = (maxOrder?.order ?? -1) + 1;

    // Copy each exercise with planned (empty) sets
    for (const log of sourceSession.exerciseLogs) {
      const newLog = await tx.exerciseLog.create({
        data: {
          sessionId: targetSessionId,
          exerciseId: log.exerciseId,
          order: order++,
        },
      });

      // Batch-create empty planned sets matching the count from the source
      const setCount = log.sets.length || 1;
      await tx.exerciseSet.createMany({
        data: Array.from({ length: setCount }, (_, i) => ({
          exerciseLogId: newLog.id,
          setNumber: i + 1,
          completed: false,
        })),
      });
    }

    // Return updated target session
    return tx.workoutSession.findFirst({
      where: { id: targetSessionId },
      include: {
        exerciseLogs: {
          include: {
            exercise: true,
            sets: { orderBy: { setNumber: "asc" } },
          },
          orderBy: { order: "asc" },
        },
      },
    });
  }));

  return NextResponse.json(result);
}
