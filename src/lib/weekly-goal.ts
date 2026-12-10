import { prisma } from "@/lib/prisma";
import { utcDateString } from "@/lib/date";
import { goalForWeekFrom, isWeeklyTarget, type GoalForWeek } from "@/lib/habit";

/** The user's weekly goal for any week, from their goal history and saved goal. */
export async function findGoalForWeek(userId: string): Promise<GoalForWeek> {
  const [user, changes] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { settings: true } }),
    prisma.weeklyGoalChange.findMany({
      where: { userId },
      select: { effectiveWeek: true, target: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const saved = (user?.settings as { weeklyTarget?: unknown } | null)?.weeklyTarget;
  return goalForWeekFrom(
    changes.map((c) => ({ effectiveWeek: utcDateString(c.effectiveWeek), target: c.target })),
    isWeeklyTarget(saved) ? saved : null,
  );
}
