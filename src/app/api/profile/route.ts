import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isWeeklyTarget, nextWeekStart, weekStartOf, type GoalChange } from "@/lib/habit";
import { clearAuthCookies } from "@/lib/auth-cookies";
import { requireAuth } from "@/lib/auth-utils";
import { parseDateOnlyUTC, requestToday } from "@/lib/date";
import { VALIDATION } from "@/constants";
import { isAllowedDateOfBirth } from "@/lib/date-of-birth";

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

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const user = await prisma.user.findUnique({
    where: { id: userId! },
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

  const body = await req.json();
  const data: Record<string, unknown> = {};

  // Validate and whitelist each field
  if ("name" in body) {
    if (body.name !== null && typeof body.name !== "string") {
      return NextResponse.json(
        { error: "name must be a string" },
        { status: 400 }
      );
    }
    if (typeof body.name === "string" && body.name.length > 100) {
      return NextResponse.json(
        { error: "name must be 100 characters or fewer" },
        { status: 400 }
      );
    }
    data.name = body.name || null;
  }

  if ("dateOfBirth" in body) {
    if (body.dateOfBirth !== null) {
      if (!isAllowedDateOfBirth(body.dateOfBirth, requestToday(req))) {
        return NextResponse.json(
          {
            error: `dateOfBirth must be a YYYY-MM-DD date for an age between ${VALIDATION.AGE_MIN} and ${VALIDATION.AGE_MAX}`,
          },
          { status: 400 }
        );
      }
      data.dateOfBirth = parseDateOnlyUTC(body.dateOfBirth);
    } else {
      data.dateOfBirth = null;
    }
  }

  if ("heightCm" in body) {
    if (body.heightCm !== null) {
      const h = Number(body.heightCm);
      if (isNaN(h) || h <= 0 || h > 300) {
        return NextResponse.json(
          { error: "heightCm must be a positive number up to 300" },
          { status: 400 }
        );
      }
      data.heightCm = h;
    } else {
      data.heightCm = null;
    }
  }

  if ("sex" in body) {
    if (body.sex !== null && body.sex !== "MALE" && body.sex !== "FEMALE") {
      return NextResponse.json(
        { error: "sex must be MALE, FEMALE or null" },
        { status: 400 }
      );
    }
    data.sex = body.sex;
  }

  if ("focus" in body) {
    if (body.focus !== null && typeof body.focus !== "string") {
      return NextResponse.json(
        { error: "focus must be a string" },
        { status: 400 }
      );
    }
    const focus = typeof body.focus === "string" ? body.focus.trim() : "";
    if (focus.length > VALIDATION.FOCUS_MAX_LENGTH) {
      return NextResponse.json(
        { error: `focus must be ${VALIDATION.FOCUS_MAX_LENGTH} characters or fewer` },
        { status: 400 }
      );
    }
    data.focus = focus || null;
  }

  if ("settings" in body) {
    if (typeof body.settings !== "object" || body.settings === null) {
      return NextResponse.json(
        { error: "settings must be a JSON object" },
        { status: 400 }
      );
    }
    if (!isWeeklyTarget(body.settings.weeklyTarget)) {
      return NextResponse.json(
        { error: "weeklyTarget must be a whole number of days from 1 to 7" },
        { status: 400 }
      );
    }
    // The weekly goal is the only setting there is; anything else sent is dropped.
    data.settings = { weeklyTarget: body.settings.weeklyTarget };
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json(
      { error: "No valid fields to update" },
      { status: 400 }
    );
  }

  const goalChanges =
    data.settings !== undefined
      ? await weeklyGoalChanges(userId!, body.settings.weeklyTarget, requestToday(req))
      : [];

  const update = prisma.user.update({ where: { id: userId! }, data, select: PROFILE_SELECT });
  if (goalChanges.length === 0) return NextResponse.json(await update);

  const [, user] = await prisma.$transaction([
    prisma.weeklyGoalChange.createMany({
      data: goalChanges.map((c) => ({
        userId: userId!,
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
  await prisma.user.deleteMany({ where: { id: userId! } });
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
