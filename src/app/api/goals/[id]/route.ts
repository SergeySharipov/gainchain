import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { parseDateOnlyUTC } from "@/lib/date";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { id } = await params;

  const goal = await prisma.goal.findUnique({ where: { id } });
  if (!goal || goal.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const { targetValue, deadline, metric, exerciseId, measurementKey } = body;

  const updated = await prisma.goal.update({
    where: { id },
    data: {
      ...(targetValue != null ? { targetValue: Number(targetValue) } : {}),
      ...(deadline !== undefined ? { deadline: deadline ? parseDateOnlyUTC(deadline) : null } : {}),
      ...(metric != null ? { metric } : {}),
      ...(exerciseId !== undefined ? { exerciseId: exerciseId ?? null } : {}),
      ...(measurementKey !== undefined ? { measurementKey: measurementKey ?? null } : {}),
    },
  });

  return NextResponse.json({ id: updated.id });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { id } = await params;

  const goal = await prisma.goal.findUnique({ where: { id } });
  if (!goal || goal.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.goal.delete({ where: { id } });
  return new NextResponse(null, { status: 204 });
}
