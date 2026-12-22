import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isWeeklyTarget, nextWeekStart, weekStartOf, type GoalChange } from "@/lib/habit";
import { clearAuthCookies } from "@/lib/auth-cookies";
import { requireAuth } from "@/lib/auth-utils";
import { parseDateOnlyUTC, requestToday } from "@/lib/date";
import { VALIDATION } from "@/constants";
import { isAllowedDateOfBirth } from "@/lib/date-of-birth";
import { parseBody } from "@/lib/request-body";

const PROFILE_SELECT = {
  id: true,
  name: true,
  email: true,
  image: true,
  dateOfBirth: true,
  heightCm: true,
  sex: true,
  focus: true,
  settings: true,
  createdAt: true,
} as const;

/** Fields left out stay as they are; null clears one. `today` is the user's, for their age. */
const profileSchema = (today: string) =>
  z.object({
    name: z
      .string()
      .max(VALIDATION.NAME_MAX_LENGTH)
      .transform((name) => name || null)
      .nullable()
      .optional(),
    dateOfBirth: z
      .string()
      .refine(
        (date) => isAllowedDateOfBirth(date, today),
        `Must be a YYYY-MM-DD date for an age between ${VALIDATION.AGE_MIN} and ${VALIDATION.AGE_MAX}`,
      )
      .transform(parseDateOnlyUTC)
      .nullable()
      .optional(),
    // Forms may send the height as typed, so a numeric string counts.
    heightCm: z.coerce.number().positive().max(300).nullable().optional(),
    sex: z.enum(["MALE", "FEMALE"]).nullable().optional(),
    focus: z
      .string()
      .trim()
      .max(VALIDATION.FOCUS_MAX_LENGTH)
      .transform((focus) => focus || null)
      .nullable()
      .optional(),
    // The weekly goal is the only setting there is; anything else sent is dropped.
    settings: z
      .object({
        weeklyTarget: z
          .number()
          .refine(isWeeklyTarget, "Must be a whole number of days from 1 to 7"),
      })
      .optional(),
  });

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: PROFILE_SELECT,
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json(user);
}

export async function PATCH(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const today = requestToday(req);
  const { data, error: invalid } = await parseBody(req, profileSchema(today));
  if (invalid) return invalid;

  if (Object.keys(data).length === 0) {
    return NextResponse.json(
      { error: "No valid fields to update" },
      { status: 400 }
    );
  }

  const goalChanges = data.settings
    ? await weeklyGoalChanges(userId, data.settings.weeklyTarget, today)
    : [];

  const update = prisma.user.update({ where: { id: userId }, data, select: PROFILE_SELECT });
  if (goalChanges.length === 0) return NextResponse.json(await update);

  const [, user] = await prisma.$transaction([
    prisma.weeklyGoalChange.createMany({
      data: goalChanges.map((c) => ({
        userId,
        effectiveWeek: parseDateOnlyUTC(c.effectiveWeek),
        target: c.target,
      })),
    }),
    update,
  ]);
  return NextResponse.json(user);
}

/**
 * Deletes the account for good. Everything the user logged goes with it: every
 * table that points at User cascades. Expiring the cookies signs them out here;
 * other devices are refused by requireAuth, which no longer finds the user.
 */
export async function DELETE() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  // deleteMany, so a second request racing the first isn't an error.
  await prisma.user.deleteMany({ where: { id: userId } });
  return clearAuthCookies(new NextResponse(null, { status: 204 }));
}

/**
 * The goal history to record when the weekly goal is set to `target` today.
 * The profile keeps the new goal for display right away, but for counting
 * weeks it applies from next Sunday, so this week and past ones keep theirs.
 * The first change also records the goal it replaces, from this week on.
 */
async function weeklyGoalChanges(userId: string, target: number, today: string): Promise<GoalChange[]> {
  const [user, earlier] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { settings: true } }),
    prisma.weeklyGoalChange.findFirst({ where: { userId }, select: { id: true } }),
  ]);
  const previous = (user?.settings as { weeklyTarget?: unknown } | null)?.weeklyTarget;
  if (previous === target) return [];
  const changes: GoalChange[] = [];
  if (!earlier && isWeeklyTarget(previous)) {
    changes.push({ effectiveWeek: weekStartOf(today), target: previous });
  }
  changes.push({ effectiveWeek: nextWeekStart(today), target });
  return changes;
}
