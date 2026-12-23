import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { parseDateOnlyUTC, requestToday, utcDateString } from "@/lib/date";
import { goalDeadline, goalTarget, measurementKey, parseBody, pastDeadline, recordId } from "@/lib/request-body";

const editGoalSchema = z.object({
  targetValue: goalTarget.optional(),
  deadline: goalDeadline,
  metric: z.enum(["REPS", "WEIGHT", "VALUE"]).optional(),
  exerciseId: recordId.nullable().optional(),
  measurementKey: measurementKey.nullable().optional(),
});

const METRICS_BY_TYPE = { EXERCISE: ["REPS", "WEIGHT"], MEASUREMENT: ["VALUE"] } as const;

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

  const { data: input, error: invalid } = await parseBody(request, editGoalSchema);
  if (invalid) return invalid;
  const { targetValue, deadline, metric, exerciseId, measurementKey } = input;

  // An overdue goal's own deadline comes back with every edit; only a new one must be ahead.
  const savedDeadline = goal.deadline && utcDateString(goal.deadline);
  if (deadline && deadline !== savedDeadline && deadline < requestToday(request)) {
    return pastDeadline();
  }

  // The goal keeps its kind, so whatever changes must still fit it.
  if (metric && !(METRICS_BY_TYPE[goal.type] as readonly string[]).includes(metric)) {
    return NextResponse.json({ error: `metric: ${metric} doesn't fit this goal` }, { status: 400 });
  }
  if (
    (goal.type === "EXERCISE" && exerciseId === null) ||
    (goal.type === "MEASUREMENT" && measurementKey === null)
  ) {
    return NextResponse.json({ error: "A goal can't lose what it tracks" }, { status: 400 });
  }
  if (
    exerciseId &&
    !(await prisma.exercise.findUnique({ where: { id: exerciseId }, select: { id: true } }))
  ) {
    return NextResponse.json({ error: "Unknown exercise" }, { status: 400 });
  }
  if (
    measurementKey &&
    !(await prisma.measurementCategory.findUnique({
      where: { userId_key: { userId, key: measurementKey } },
      select: { id: true },
    }))
  ) {
    return NextResponse.json({ error: "Unknown measurement" }, { status: 400 });
  }

  const updated = await prisma.goal.update({
    where: { id },
    data: {
      ...(targetValue !== undefined ? { targetValue } : {}),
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

  // One step, so of two deletes at once (one sent as the page closed, one after
  // the reload) the later finds nothing instead of failing.
  const { count } = await prisma.goal.deleteMany({ where: { id, userId } });
  if (count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}
