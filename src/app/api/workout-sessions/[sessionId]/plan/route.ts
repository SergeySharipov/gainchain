import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { retryOnUniqueViolation } from "@/lib/prisma-errors";
import { PLAN_LIMITS } from "@/lib/generated-workout";

const planSchema = z.object({
  exercises: z
    .array(
      z.object({
        exerciseId: z.string().min(1),
        sets: z
          .array(
            z.object({
              weight: z.number().min(0).max(PLAN_LIMITS.MAX_WEIGHT),
              reps: z.number().int().min(1).max(PLAN_LIMITS.MAX_REPS),
            }),
          )
          .max(PLAN_LIMITS.SETS),
      }),
    )
    .min(1)
    .max(PLAN_LIMITS.EXERCISES),
});

// POST: Add a whole workout plan (exercises with planned sets) in one go.
// All of it is saved or none is, so a failed add can be retried without
// leaving half the plan behind to be added twice.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const { error, userId } = await requireAuth();
  if (error) return error;
  const { sessionId } = await params;

  const parsed = planSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid workout plan" }, { status: 400 });
  }
  const { exercises } = parsed.data;

  const session = await prisma.workoutSession.findFirst({
    where: { id: sessionId, userId: userId! },
    select: { id: true },
  });
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const exerciseIds = [...new Set(exercises.map((e) => e.exerciseId))];
  const found = await prisma.exercise.count({ where: { id: { in: exerciseIds } } });
  if (found !== exerciseIds.length) {
    return NextResponse.json({ error: "Unknown exercise in plan" }, { status: 400 });
  }

  // Appends at the next free order, which an overlapping add can take first;
  // the whole plan is then retried.
  const updated = await retryOnUniqueViolation(() =>
    prisma.$transaction(async (tx) => {
      const maxOrder = await tx.exerciseLog.findFirst({
        where: { sessionId },
        orderBy: { order: "desc" },
        select: { order: true },
      });
      let order = (maxOrder?.order ?? -1) + 1;

      for (const { exerciseId, sets } of exercises) {
        await tx.exerciseLog.create({
          data: {
            sessionId,
            exerciseId,
            order: order++,
            sets: {
              create: sets.map(({ weight, reps }, index) => ({
                setNumber: index + 1,
                weight,
                reps,
                completed: false,
              })),
            },
          },
        });
      }

      return tx.workoutSession.findUniqueOrThrow({
        where: { id: sessionId },
        include: {
          exerciseLogs: {
            include: { exercise: true, sets: { orderBy: { setNumber: "asc" } } },
            orderBy: { order: "asc" },
          },
        },
      });
    }),
  );

  return NextResponse.json(updated, { status: 201 });
}
