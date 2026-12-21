import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { WEIGHT_KEY } from "@/lib/measurement-presets";
import { requireAuth } from "@/lib/auth-utils";
import { parseDateOnlyUTC, requestToday, utcDateString } from "@/lib/date";
import { compareStrength, MAX_REPS, RECENT_DAYS, type StrengthNorms } from "@/lib/strength-comparison";
import { liftEquivalentFor } from "@/lib/strength-groups";
import norms from "@/lib/strength-norms.json";

/**
 * How the user's current strength on an exercise compares with raw
 * competitive lifters of their sex, age and bodyweight: directly for the
 * competition lifts, roughly for exercises with a ratio to one. `comparison`
 * is null for an exercise that can't be compared.
 */
export async function GET(request: Request) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const exerciseId = new URL(request.url).searchParams.get("exerciseId");
  if (!exerciseId) {
    return NextResponse.json({ error: "exerciseId required" }, { status: 400 });
  }

  const exercise = await prisma.exercise.findUnique({
    where: { id: exerciseId },
    select: { name: true },
  });
  if (!exercise) {
    return NextResponse.json({ error: "Exercise not found" }, { status: 404 });
  }
  const equivalent = liftEquivalentFor(exercise.name);
  if (!equivalent) return NextResponse.json({ comparison: null });

  const today = requestToday(request);
  const since = parseDateOnlyUTC(today);
  since.setUTCDate(since.getUTCDate() - RECENT_DAYS);

  const [user, bodyweight, sets] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId! },
      select: { sex: true, dateOfBirth: true },
    }),
    prisma.bodyMeasurement.findFirst({
      where: { userId: userId!, type: WEIGHT_KEY },
      orderBy: { date: "desc" },
      select: { value: true, unit: true, date: true },
    }),
    prisma.exerciseSet.findMany({
      where: {
        completed: true,
        weight: { gt: 0 },
        reps: { gte: 1, lte: MAX_REPS },
        exerciseLog: { exerciseId, session: { userId: userId!, date: { gte: since } } },
      },
      select: { weight: true, reps: true, exerciseLog: { select: { session: { select: { date: true } } } } },
    }),
  ]);

  const comparison = compareStrength(
    {
      equivalent,
      sex: user?.sex ?? null,
      dateOfBirth: user?.dateOfBirth ? utcDateString(user.dateOfBirth) : null,
      bodyweight: bodyweight
        ? { value: bodyweight.value, unit: bodyweight.unit, date: utcDateString(bodyweight.date) }
        : null,
      sets: sets.map((s) => ({
        weight: s.weight!,
        reps: s.reps!,
        date: utcDateString(s.exerciseLog.session.date),
      })),
      today,
    },
    norms as StrengthNorms,
  );
  return NextResponse.json({ comparison });
}
