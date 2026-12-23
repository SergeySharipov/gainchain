import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { loadGoals } from "@/lib/goal-values";
import { parseDateOnlyUTC, requestToday } from "@/lib/date";
import { goalDeadline, goalTarget, measurementKey, parseBody, pastDeadline, recordId } from "@/lib/request-body";

// An exercise goal tracks its best reps or weight; a measurement goal tracks
// the latest reading, so each kind takes only its own metrics.
const createGoalSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("EXERCISE"),
    exerciseId: recordId,
    metric: z.enum(["REPS", "WEIGHT"]),
    targetValue: goalTarget,
    deadline: goalDeadline,
  }),
  z.object({
    type: z.literal("MEASUREMENT"),
    measurementKey,
    metric: z.literal("VALUE"),
    targetValue: goalTarget,
    deadline: goalDeadline,
  }),
]);

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  return NextResponse.json(await loadGoals(userId));
}

export async function POST(request: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { data: input, error: invalid } = await parseBody(request, createGoalSchema);
  if (invalid) return invalid;

  const today = requestToday(request);
  if (input.deadline && input.deadline < today) return pastDeadline();

  const unknown =
    input.type === "EXERCISE"
      ? !(await prisma.exercise.findUnique({ where: { id: input.exerciseId }, select: { id: true } }))
      : !(await prisma.measurementCategory.findUnique({
          where: { userId_key: { userId, key: input.measurementKey } },
          select: { id: true },
        }));
  if (unknown) {
    return NextResponse.json(
      { error: input.type === "EXERCISE" ? "Unknown exercise" : "Unknown measurement" },
      { status: 400 },
    );
  }

  const goal = await prisma.goal.create({
    data: {
      userId,
      type: input.type,
      exerciseId: input.type === "EXERCISE" ? input.exerciseId : null,
      measurementKey: input.type === "MEASUREMENT" ? input.measurementKey : null,
      metric: input.metric,
      targetValue: input.targetValue,
      startDate: parseDateOnlyUTC(today),
      deadline: input.deadline ? parseDateOnlyUTC(input.deadline) : null,
    },
  });

  return NextResponse.json({ id: goal.id }, { status: 201 });
}
