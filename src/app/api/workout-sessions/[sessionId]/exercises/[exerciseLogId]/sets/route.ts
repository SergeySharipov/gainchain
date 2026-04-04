import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

// POST: Create a new set (completed if difficulty provided, planned otherwise)
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string; exerciseLogId: string }> }
) {
  const { error } = await requireAuth();
  if (error) return error;
  const { exerciseLogId } = await params;
  const { weight, reps, difficulty } = await req.json();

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
  { params: _params }: { params: Promise<{ sessionId: string; exerciseLogId: string }> }
) {
  const { error } = await requireAuth();
  if (error) return error;
  const { setId, weight, reps, difficulty } = await req.json();

  const isCompleted = !!difficulty;

  if (isCompleted) {
    const set = await prisma.exerciseSet.update({
      where: { id: setId },
      data: { weight, reps, difficulty, completed: true, timestamp: new Date() },
    });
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
