import type { Prisma } from "@prisma/client";

// A gym day is a session the user marked as attended, or one with at least one completed set.
export const gymDayWhere: Prisma.WorkoutSessionWhereInput = {
  OR: [
    { attended: true },
    { exerciseLogs: { some: { sets: { some: { completed: true } } } } },
  ],
};
