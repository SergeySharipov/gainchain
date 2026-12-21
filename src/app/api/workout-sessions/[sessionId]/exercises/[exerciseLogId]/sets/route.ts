import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { retryOnUniqueViolation } from "@/lib/prisma-errors";
import { difficulty, parseBody, recordId, setReps, setWeight } from "@/lib/request-body";

const addSetSchema = z.object({
  weight: setWeight,
  reps: setReps,
  difficulty: difficulty.nullish(),
  // Hints for restoring a deleted set; anything unusable falls back below.
  setNumber: z.unknown().optional(),
  timestamp: z.unknown().optional(),
});

const editSetSchema = z.object({
  setId: recordId,
  weight: setWeight.optional(),
  reps: setReps.optional(),
  difficulty: difficulty.nullish(),
});

const deleteSetSchema = z.object({ setId: recordId });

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
  const { data, error: invalid } = await parseBody(req, addSetSchema);
  if (invalid) return invalid;
  const { weight, reps, difficulty, setNumber, timestamp } = data;

  const exerciseLog = await verifyOwnership(userId!, sessionId, exerciseLogId);
  if (!exerciseLog) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Restoring a deleted set: reuse its slot when still free so order is kept.
  const wantedNumber =
    typeof setNumber === "number" && Number.isInteger(setNumber) && setNumber > 0
      ? setNumber
      : null;
  const restoredTimestamp =
    typeof timestamp === "string" && !Number.isNaN(Date.parse(timestamp))
      ? new Date(timestamp)
      : new Date();

  // Two adds at once can pick the same set number; the loser retries with a fresh one.
  const set = await retryOnUniqueViolation(async () => {
    const slotTaken =
      wantedNumber != null &&
      (await prisma.exerciseSet.findFirst({
        where: { exerciseLogId, setNumber: wantedNumber },
        select: { id: true },
      })) != null;

    const maxSet = await prisma.exerciseSet.findFirst({
      where: { exerciseLogId },
      orderBy: { setNumber: "desc" },
      select: { setNumber: true },
    });

    return prisma.exerciseSet.create({
      data: {
        exerciseLogId,
        setNumber:
          wantedNumber != null && !slotTaken
            ? wantedNumber
            : (maxSet?.setNumber ?? 0) + 1,
        weight,
        reps,
        difficulty: difficulty ?? null,
        completed: !!difficulty,
        timestamp: restoredTimestamp,
      },
    });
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
  const { data, error: invalid } = await parseBody(req, editSetSchema);
  if (invalid) return invalid;
  const { setId, weight, reps, difficulty } = data;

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
      // The timestamp is when the set was done: set it when the set becomes
      // completed, and leave it alone on later edits (a fix-up from home
      // hours later mustn't stretch the workout's duration).
      ...(isCompleted && !existingSet.completed ? { timestamp: new Date() } : {}),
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
  const { data, error: invalid } = await parseBody(req, deleteSetSchema);
  if (invalid) return invalid;
  const { setId } = data;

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
