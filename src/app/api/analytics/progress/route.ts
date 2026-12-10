import { NextRequest, NextResponse } from "next/server";
import type { MuscleGroup } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { parseDateOnlyUTC, requestToday, utcDateString } from "@/lib/date";
import { estimateOneRepMax, findWeightPRs, liftTrend, type DayBest } from "@/lib/strength";

// Periods are whole weeks ending today, so weekly buckets are always full
// 7-day windows and the previous period has exactly the same length.
const PERIOD_WEEKS = { "1m": 4, "3m": 13, "6m": 26, "1y": 52 } as const;
type ProgressPeriod = keyof typeof PERIOD_WEEKS;

const TOP_LIFTS = 5;

const DAY_MS = 86_400_000;

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

type PeriodTotals = { gymDays: number; prs: number };

function emptyTotals(): PeriodTotals {
  return { gymDays: 0, prs: 0 };
}

export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const param = req.nextUrl.searchParams.get("period") ?? "3m";
  if (!(param in PERIOD_WEEKS)) {
    return NextResponse.json({ error: "Invalid period" }, { status: 400 });
  }
  const weeks = PERIOD_WEEKS[param as ProgressPeriod];
  const days = weeks * 7;

  const today = parseDateOnlyUTC(requestToday(req));
  const start = addDays(today, -(days - 1));
  const prevStart = addDays(start, -days);
  const end = new Date(today.getTime() + DAY_MS - 1);
  const startKey = utcDateString(start);
  const prevStartKey = utcDateString(prevStart);

  const [sessions, weightedSets] = await Promise.all([
    prisma.workoutSession.findMany({
      where: { userId: userId!, date: { gte: prevStart, lte: end } },
      select: {
        date: true,
        attended: true,
        exerciseLogs: {
          select: {
            exercise: { select: { muscleGroup: true } },
            _count: { select: { sets: { where: { completed: true } } } },
          },
        },
      },
      orderBy: { date: "asc" },
    }),
    // All-time history: PRs need the running best before the period, and lift
    // trends compare with the last time a lift was done, however long ago.
    prisma.exerciseSet.findMany({
      where: {
        completed: true,
        weight: { gt: 0 },
        exerciseLog: { session: { userId: userId!, date: { lte: end } } },
      },
      select: {
        weight: true,
        reps: true,
        exerciseLog: {
          select: {
            exercise: { select: { id: true, name: true, isTimeBased: true } },
            session: { select: { date: true } },
          },
        },
      },
      orderBy: { exerciseLog: { session: { date: "asc" } } },
    }),
  ]);

  const current = emptyTotals();
  const previous = emptyTotals();
  const weeklyGymDays: number[] = Array(weeks).fill(0);
  const previousWeeklyGymDays: number[] = Array(weeks).fill(0);
  const gymDayKeys = { current: new Set<string>(), previous: new Set<string>() };
  const muscleSets = new Map<MuscleGroup, number>();

  for (const session of sessions) {
    const isCurrent = session.date >= start;
    const totals = isCurrent ? current : previous;

    let hasCompletedSet = false;
    for (const log of session.exerciseLogs) {
      const sets = log._count.sets;
      if (sets === 0) continue;
      hasCompletedSet = true;
      if (isCurrent) {
        const group = log.exercise.muscleGroup;
        muscleSets.set(group, (muscleSets.get(group) ?? 0) + sets);
      }
    }

    // A gym day is an attended session or one with a completed set (see gymDayWhere).
    if (!session.attended && !hasCompletedSet) continue;
    const dateKey = utcDateString(session.date);
    const keys = isCurrent ? gymDayKeys.current : gymDayKeys.previous;
    if (keys.has(dateKey)) continue;
    keys.add(dateKey);
    totals.gymDays++;
    const periodStart = isCurrent ? start : prevStart;
    const week = Math.floor((session.date.getTime() - periodStart.getTime()) / (7 * DAY_MS));
    (isCurrent ? weeklyGymDays : previousWeeklyGymDays)[week]++;
  }

  const history = weightedSets.map((set) => ({
    exercise: set.exerciseLog.exercise,
    weight: set.weight!,
    reps: set.reps ?? 0,
    dateKey: utcDateString(set.exerciseLog.session.date),
  }));

  const prs = findWeightPRs(
    history.map(({ exercise, weight, dateKey }) => ({
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      weight,
      dateKey,
    })),
  );
  for (const pr of prs) {
    if (pr.dateKey >= startKey) current.prs++;
    else if (pr.dateKey >= prevStartKey) previous.prs++;
  }

  // Best estimated 1RM per exercise per day, all time, oldest first.
  const lifts = new Map<string, { name: string; setsInPeriod: number; days: Map<string, number> }>();
  for (const { exercise, weight, reps, dateKey } of history) {
    if (exercise.isTimeBased || reps <= 0) continue;
    let lift = lifts.get(exercise.id);
    if (!lift) {
      lift = { name: exercise.name, setsInPeriod: 0, days: new Map() };
      lifts.set(exercise.id, lift);
    }
    if (dateKey >= startKey) lift.setsInPeriod++;
    const oneRepMax = estimateOneRepMax(weight, reps);
    const dayBest = lift.days.get(dateKey);
    if (dayBest === undefined || oneRepMax > dayBest) lift.days.set(dateKey, oneRepMax);
  }

  // Most-trained lifts this period that have something to compare with.
  const ranked = [...lifts.entries()].flatMap(([exerciseId, lift]) => {
    const dayBests: DayBest[] = [...lift.days.entries()].map(([date, oneRepMax]) => ({
      date,
      oneRepMax: Math.round(oneRepMax * 10) / 10,
    }));
    const trend = liftTrend(dayBests, startKey);
    if (!trend) return [];
    return [{ setsInPeriod: lift.setsInPeriod, trend: { exerciseId, exerciseName: lift.name, ...trend } }];
  });
  const liftTrends = ranked
    .sort(
      (a, b) =>
        b.trend.daysInPeriod - a.trend.daysInPeriod || b.setsInPeriod - a.setsInPeriod,
    )
    .slice(0, TOP_LIFTS)
    .map((r) => r.trend);

  return NextResponse.json({
    period: param,
    weeks,
    start: startKey,
    end: utcDateString(today),
    current,
    previous,
    weeklyGymDays,
    previousWeeklyGymDays,
    lifts: liftTrends,
    muscleSets: [...muscleSets.entries()]
      .map(([muscleGroup, sets]) => ({ muscleGroup, sets }))
      .sort((a, b) => b.sets - a.sets),
  });
}
