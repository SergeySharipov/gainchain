import { prisma } from "@/lib/prisma";
import { utcDateString } from "@/lib/date";
import { firstReachedDate, goalDirection } from "@/lib/goal-progress";

/**
 * The user's goals with their progress: an exercise goal's best reps or weight
 * since it began, a measurement goal's latest reading and where it started,
 * and the day each was first reached.
 */
export async function loadGoals(userId: string) {
  const goals = await prisma.goal.findMany({
    where: { userId },
    include: { exercise: { select: { id: true, name: true, muscleGroup: true, isTimeBased: true } } },
    orderBy: { createdAt: "asc" },
  });

  // Fetch measurement category labels for measurement goals
  const measurementKeys = goals
    .filter((g) => g.type === "MEASUREMENT" && g.measurementKey)
    .map((g) => g.measurementKey!);

  const categories =
    measurementKeys.length > 0
      ? await prisma.measurementCategory.findMany({
          where: { userId, key: { in: measurementKeys } },
          select: { key: true, label: true, unit: true },
        })
      : [];

  const categoryMap = Object.fromEntries(categories.map((c) => [c.key, c]));

  // Calculate current progress for each goal (only count results after goal.startDate)
  const results = await Promise.all(
    goals.map(async (goal) => {
      let currentValue: number | null = null;
      let startValue: number | null = null;
      let reachedAt: string | null = null;
      let unit: string | undefined;
      if (goal.type === "EXERCISE" && goal.exerciseId) {
        const sets = await prisma.exerciseSet.findMany({
          where: {
            completed: true,
            // A set without reps lifted nothing, whatever weight was on the bar.
            reps: { gt: 0 },
            exerciseLog: {
              exerciseId: goal.exerciseId,
              session: {
                userId,
                date: { gte: goal.startDate },
              },
            },
          },
          select: { reps: true, weight: true, exerciseLog: { select: { session: { select: { date: true } } } } },
          orderBy: { exerciseLog: { session: { date: "asc" } } },
        });

        if (sets.length > 0 && (goal.metric === "REPS" || goal.metric === "WEIGHT")) {
          const results = sets.map((s) => ({
            date: utcDateString(s.exerciseLog.session.date),
            value: (goal.metric === "REPS" ? s.reps : s.weight) ?? 0,
          }));
          const best = Math.max(...results.map((r) => r.value));
          currentValue = best > 0 ? best : null;
          reachedAt = firstReachedDate(results, goal.targetValue, "up");
        }
      } else if (goal.type === "MEASUREMENT" && goal.measurementKey) {
        const entries = await prisma.bodyMeasurement.findMany({
          where: {
            userId,
            type: goal.measurementKey,
            date: { gte: goal.startDate },
          },
          orderBy: { date: "asc" },
        });
        const entry = entries.at(-1);
        if (entry) {
          currentValue = entry.value;
          unit = entry.unit;
          // Where the user stood when the goal began: it tells a "get down to 80"
          // goal from a "get up to 80" one, and is the start of the progress bar.
          // Prefer the latest entry on or before the start day; for someone who
          // had never logged this measurement, fall back to their first entry after.
          const before = await prisma.bodyMeasurement.findFirst({
            where: { userId, type: goal.measurementKey, date: { lte: goal.startDate } },
            orderBy: { date: "desc" },
          });
          const baseline =
            before ??
            (await prisma.bodyMeasurement.findFirst({
              where: { userId, type: goal.measurementKey, date: { gt: goal.startDate } },
              orderBy: { date: "asc" },
            }));
          startValue = baseline?.value ?? null;
          reachedAt = firstReachedDate(
            entries.map((e) => ({ date: utcDateString(e.date), value: e.value })),
            goal.targetValue,
            goalDirection({ type: goal.type, targetValue: goal.targetValue, startValue }),
          );
        }
        const cat = categoryMap[goal.measurementKey];
        if (cat) unit = cat.unit;
      }

      const cat =
        goal.type === "MEASUREMENT" && goal.measurementKey
          ? categoryMap[goal.measurementKey]
          : undefined;

      const repsUnit = goal.exercise?.isTimeBased ? "s" : "reps";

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
        reachedAt,
        unit: unit ?? (goal.metric === "WEIGHT" ? "lb" : goal.metric === "REPS" ? repsUnit : undefined),
      };
    }),
  );

  return results;
}
