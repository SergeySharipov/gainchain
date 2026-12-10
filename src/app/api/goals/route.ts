import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { parseDateOnlyUTC, requestToday, utcDateString } from "@/lib/date";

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

  const body = await request.json();
  const { type, exerciseId, measurementKey, metric, targetValue, deadline } = body;

  if (!type || !metric || targetValue == null) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }
  if (type === "EXERCISE" && !exerciseId) {
    return NextResponse.json({ error: "exerciseId required for exercise goals" }, { status: 400 });
  }
  if (type === "MEASUREMENT" && !measurementKey) {
    return NextResponse.json({ error: "measurementKey required for measurement goals" }, { status: 400 });
  }

  const goal = await prisma.goal.create({
    data: {
      userId: userId!,
      type,
      exerciseId: exerciseId ?? null,
      measurementKey: measurementKey ?? null,
      metric,
      targetValue: Number(targetValue),
      startDate: parseDateOnlyUTC(requestToday(request)),
      deadline: deadline ? parseDateOnlyUTC(deadline) : null,
    },
  });

  return NextResponse.json({ id: goal.id }, { status: 201 });
}
