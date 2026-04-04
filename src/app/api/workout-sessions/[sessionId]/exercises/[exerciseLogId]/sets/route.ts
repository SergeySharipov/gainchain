import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { calculateBTCReward, getStreakMultiplier } from "@/lib/btc-rewards";

async function calcBTC(userId: string, sessionId: string) {
  const baseBTC = calculateBTCReward();
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const gymDaysCount = await prisma.gymDay.count({
    where: { userId, date: { gte: weekAgo } },
  });
  const multiplier = getStreakMultiplier(gymDaysCount);
  const btcEarned = Math.round(baseBTC * multiplier);
  await prisma.user.update({
    where: { id: userId },
    data: { totalBTC: { increment: btcEarned } },
  });
  await prisma.workoutSession.update({
    where: { id: sessionId },
    data: { totalBTCEarned: { increment: btcEarned } },
  });
  return { btcEarned, multiplier };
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

  const maxSet = await prisma.exerciseSet.findFirst({
    where: { exerciseLogId },
    orderBy: { setNumber: "desc" },
    select: { setNumber: true },
  });

  const isCompleted = !!difficulty;

  if (isCompleted) {
    const { btcEarned, multiplier } = await calcBTC(userId!, sessionId);
    const set = await prisma.exerciseSet.create({
      data: {
        exerciseLogId,
        setNumber: (maxSet?.setNumber ?? 0) + 1,
        weight,
        reps,
        difficulty,
        completed: true,
        btcEarned,
        timestamp: new Date(),
      },
    });
    return NextResponse.json({ ...set, btcEarned, multiplier }, { status: 201 });
  }

  const set = await prisma.exerciseSet.create({
    data: {
      exerciseLogId,
      setNumber: (maxSet?.setNumber ?? 0) + 1,
      weight,
      reps,
      difficulty: null,
      completed: false,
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
  const { sessionId } = await params;
  const { setId, weight, reps, difficulty } = await req.json();

  const isCompleted = !!difficulty;

  if (isCompleted) {
    const existing = await prisma.exerciseSet.findUnique({
      where: { id: setId },
      select: { completed: true },
    });
    const wasPending = existing && !existing.completed;

    const set = await prisma.exerciseSet.update({
      where: { id: setId },
      data: { weight, reps, difficulty, completed: true, timestamp: new Date() },
    });

    if (wasPending) {
      const { btcEarned, multiplier } = await calcBTC(userId!, sessionId);
      return NextResponse.json({ ...set, btcEarned, multiplier });
    }
    return NextResponse.json(set);
  }

  const set = await prisma.exerciseSet.update({
    where: { id: setId },
    data: { weight, reps, difficulty: null, completed: false, timestamp: new Date() },
  });
  return NextResponse.json(set);
}

// DELETE: Remove a specific set
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string; exerciseLogId: string }> }
) {
  const { error } = await requireAuth();
  if (error) return error;
  const { setId } = await req.json();

  await prisma.exerciseSet.delete({ where: { id: setId } });

  return NextResponse.json({ success: true });
}
