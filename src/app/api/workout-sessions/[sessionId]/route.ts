import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId } = await params;

  const session = await prisma.workoutSession.findFirst({
    where: { id: sessionId, userId: userId! },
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

  if (!session) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(session);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId } = await params;
  const body = await req.json();

  // Whitelist allowed fields to prevent mass assignment
  const allowedFields: Record<string, unknown> = {};
  if (body.duration !== undefined) allowedFields.duration = body.duration;
  if (typeof body.attended === "boolean") allowedFields.attended = body.attended;
  if (body.completedAt !== undefined)
    allowedFields.completedAt = body.completedAt;

  const session = await prisma.workoutSession.updateMany({
    where: { id: sessionId, userId: userId! },
    data: allowedFields,
  });

  return NextResponse.json(session);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId } = await params;

  await prisma.workoutSession.deleteMany({
    where: { id: sessionId, userId: userId! },
  });

  return NextResponse.json({ ok: true });
}
