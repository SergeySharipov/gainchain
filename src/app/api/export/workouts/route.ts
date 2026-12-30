import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { csvResponse, toCsv } from "@/lib/csv";
import { utcDateString } from "@/lib/date";
import { WEIGHT_CAPTION } from "@/lib/load-type";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";

const HEADER = [
  "Date",
  "Exercise",
  "Muscle group",
  "Set",
  "Weight (lb)",
  "Weight type",
  "Reps",
  "Seconds",
  "Difficulty",
];

/** Every completed set, oldest first, one per row. Planned sets are left out. */
export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const sessions = await prisma.workoutSession.findMany({
    where: { userId },
    orderBy: { date: "asc" },
    select: {
      date: true,
      exerciseLogs: {
        orderBy: { order: "asc" },
        select: {
          exercise: { select: { name: true, muscleGroup: true, isTimeBased: true, loadType: true } },
          sets: {
            where: { completed: true },
            orderBy: { setNumber: "asc" },
            select: { setNumber: true, weight: true, reps: true, difficulty: true },
          },
        },
      },
    },
  });

  const rows = sessions.flatMap(({ date, exerciseLogs }) =>
    exerciseLogs.flatMap(({ exercise, sets }) =>
      sets.map((set) => [
        utcDateString(date),
        exercise.name,
        MUSCLE_GROUP_CONFIG[exercise.muscleGroup].label,
        set.setNumber,
        set.weight,
        WEIGHT_CAPTION[exercise.loadType],
        // A timed exercise stores its seconds as reps.
        exercise.isTimeBased ? null : set.reps,
        exercise.isTimeBased ? set.reps : null,
        set.difficulty?.toLowerCase() ?? null,
      ]),
    ),
  );

  return csvResponse(toCsv(HEADER, rows), "gainchain-workouts.csv");
}
