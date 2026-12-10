import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { parseDateOnlyUTC, requestToday, utcDateString } from "@/lib/date";
import { goalDeadline, goalTarget, measurementKey, parseBody, recordId } from "@/lib/request-body";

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

  const goals = await prisma.goal.findMany({
    where: { userId: userId! },
    include: { exercise: { select: { id: true, name: true, muscleGroup: true } } },
    orderBy: { createdAt: "asc" },
  });

  // Fetch measurement category labels for measurement goals
  const measurementKeys = goals
    .filter((g) => g.type === "MEASUREMENT" && g.measurementKey)
    .map((g) => g.measurementKey!);

  const categories =
    measurementKeys.length > 0
      ? await prisma.measurementCategory.findMany({
          where: { userId: userId!, key: { in: measurementKeys } },
          select: { key: true, label: true, unit: true },
        })
      : [];

  const categoryMap = Object.fromEntries(categories.map((c) => [c.key, c]));

  // Calculate current progress for each goal (only count results after goal.startDate)
  const results = await Promise.all(
    goals.map(async (goal) => {
      let currentValue: number | null = null;
      let startValue: number | null = null;
      let unit: string | undefined;
      if (goal.type === "EXERCISE" && goal.exerciseId) {
        const sets = await prisma.exerciseSet.findMany({
          where: {
            completed: true,
            exerciseLog: {
              exerciseId: goal.exerciseId,
              session: {
                userId: userId!,
                date: { gte: goal.startDate },
              },
            },
          },
          select: { reps: true, weight: true },
        });

        if (sets.length > 0) {
          if (goal.metric === "REPS") {
            const maxReps = Math.max(...sets.map((s) => s.reps ?? 0));
            currentValue = maxReps > 0 ? maxReps : null;
          } else if (goal.metric === "WEIGHT") {
            const maxWeight = Math.max(...sets.map((s) => s.weight ?? 0));
            currentValue = maxWeight > 0 ? maxWeight : null;
          }
        }
      } else if (goal.type === "MEASUREMENT" && goal.measurementKey) {
        const entry = await prisma.bodyMeasurement.findFirst({
          where: {
            userId: userId!,
            type: goal.measurementKey,
            date: { gte: goal.startDate },
          },
          orderBy: { date: "desc" },
        });
        if (entry) {
          currentValue = entry.value;
          unit = entry.unit;
          // Where the user stood when the goal began: it tells a "get down to 80"
          // goal from a "get up to 80" one, and is the start of the progress bar.
          // Prefer the latest entry on or before the start day; for someone who
          // had never logged this measurement, fall back to their first entry after.
          const before = await prisma.bodyMeasurement.findFirst({
            where: { userId: userId!, type: goal.measurementKey, date: { lte: goal.startDate } },
            orderBy: { date: "desc" },
          });
          const baseline =
            before ??
            (await prisma.bodyMeasurement.findFirst({
              where: { userId: userId!, type: goal.measurementKey, date: { gt: goal.startDate } },
              orderBy: { date: "asc" },
            }));
          startValue = baseline?.value ?? null;
        }
        const cat = categoryMap[goal.measurementKey];
        if (cat) unit = cat.unit;
      }

      const cat =
        goal.type === "MEASUREMENT" && goal.measurementKey
          ? categoryMap[goal.measurementKey]
          : undefined;

      return {
        id: goal.id,
        type: goal.type,
        exerciseId: goal.exerciseId,
        exerciseName: goal.exercise?.name ?? null,
        muscleGroup: goal.exercise?.muscleGroup ?? null,
        measurementKey: goal.measurementKey,
        measurementLabel: cat?.label ?? goal.measurementKey,
        metric: goal.metric,
        targetValue: goal.targetValue,
        startDate: utcDateString(goal.startDate),
        deadline: goal.deadline ? utcDateString(goal.deadline) : null,
        createdAt: goal.createdAt.toISOString(),
        currentValue,
        startValue,
        unit: unit ?? (goal.metric === "WEIGHT" ? "lb" : goal.metric === "REPS" ? "reps" : undefined),
      };
    }),
  );

  return NextResponse.json(results);
}

export async function POST(request: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { data: input, error: invalid } = await parseBody(request, createGoalSchema);
  if (invalid) return invalid;

  const unknown =
    input.type === "EXERCISE"
      ? !(await prisma.exercise.findUnique({ where: { id: input.exerciseId }, select: { id: true } }))
      : !(await prisma.measurementCategory.findUnique({
          where: { userId_key: { userId: userId!, key: input.measurementKey } },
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
      userId: userId!,
      type: input.type,
      exerciseId: input.type === "EXERCISE" ? input.exerciseId : null,
      measurementKey: input.type === "MEASUREMENT" ? input.measurementKey : null,
      metric: input.metric,
      targetValue: input.targetValue,
      startDate: parseDateOnlyUTC(requestToday(request)),
      deadline: input.deadline ? parseDateOnlyUTC(input.deadline) : null,
    },
  });

  return NextResponse.json({ id: goal.id }, { status: 201 });
}
