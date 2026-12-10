import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { parseBody } from "@/lib/request-body";

// Only these fields can be changed; anything else sent is dropped.
const editSessionSchema = z.object({
  /** Seconds. */
  duration: z.number().int().min(0).max(24 * 60 * 60).nullable().optional(),
  attended: z.boolean().optional(),
  completedAt: z.iso.datetime({ offset: true }).nullable().optional(),
});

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
  const { data, error: invalid } = await parseBody(req, editSessionSchema);
  if (invalid) return invalid;

  const session = await prisma.workoutSession.updateMany({
    where: { id: sessionId, userId: userId! },
    data,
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
