import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { localDateString, parseDateOnlyUTC, utcDateString } from "@/lib/date";
import { estimateOneRepMax, findWeightPRs } from "@/lib/strength";

// Periods are whole weeks ending today, so weekly buckets are always full
// 7-day windows and the previous period has exactly the same length.
const PERIOD_WEEKS = { "1m": 4, "3m": 13, "6m": 26, "1y": 52 } as const;
type ProgressPeriod = keyof typeof PERIOD_WEEKS;

const TOP_LIFTS = 5;
// Days an exercise needs within the period before it gets a trend.
const MIN_TREND_DAYS = 2;
// Days averaged at each end of a trend, so one light day doesn't define it.
const MAX_TREND_EDGE_DAYS = 3;

const DAY_MS = 86_400_000;

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

type PeriodTotals = { gymDays: number; sets: number; volume: number; prs: number };

function emptyTotals(): PeriodTotals {
  return { gymDays: 0, sets: 0, volume: 0, prs: 0 };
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

  const today = parseDateOnlyUTC(localDateString());
  const start = addDays(today, -(days - 1));
  const prevStart = addDays(start, -days);
  const end = new Date(today.getTime() + DAY_MS - 1);

  const [sessions, weightedSets] = await Promise.all([
    prisma.workoutSession.findMany({
      where: { userId: userId!, date: { gte: prevStart, lte: end } },
      select: {
        date: true,
        attended: true,
        exerciseLogs: {
          select: {
            exercise: { select: { id: true, name: true, isTimeBased: true } },
            sets: {
              where: { completed: true },
              select: { weight: true, reps: true },
            },
          },
        },
      },
      orderBy: { date: "asc" },
    }),
    // PRs need all-time history so the running best before the period is known.
    prisma.exerciseSet.findMany({
      where: {
        completed: true,
        weight: { gt: 0 },
        exerciseLog: { session: { userId: userId!, date: { lte: end } } },
      },
      select: {
        weight: true,
        exerciseLog: {
          select: {
            exercise: { select: { id: true, name: true } },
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
  const gymDayKeys = { current: new Set<string>(), previous: new Set<string>() };

  // Best estimated 1RM per exercise per day, current period only.
  const liftDays = new Map<string, { name: string; sets: number; days: Map<string, number> }>();

  for (const session of sessions) {
    const isCurrent = session.date >= start;
    const totals = isCurrent ? current : previous;
    const dateKey = utcDateString(session.date);

    let hasCompletedSet = false;
    for (const log of session.exerciseLogs) {
      if (log.sets.length === 0) continue;
      hasCompletedSet = true;
      totals.sets += log.sets.length;
      // Time-based exercises store seconds in `reps`, so they have no volume or 1RM.
      if (log.exercise.isTimeBased) continue;

      for (const set of log.sets) {
        const weight = set.weight ?? 0;
        const reps = set.reps ?? 0;
        totals.volume += weight * reps;
        if (!isCurrent || weight <= 0 || reps <= 0) continue;

        let lift = liftDays.get(log.exercise.id);
        if (!lift) {
          lift = { name: log.exercise.name, sets: 0, days: new Map() };
          liftDays.set(log.exercise.id, lift);
        }
        lift.sets++;
        const oneRepMax = estimateOneRepMax(weight, reps);
        const dayBest = lift.days.get(dateKey);
        if (dayBest === undefined || oneRepMax > dayBest) lift.days.set(dateKey, oneRepMax);
      }
    }

    // A gym day is an attended session or one with a completed set (see gymDayWhere).
    if (!session.attended && !hasCompletedSet) continue;
    const keys = isCurrent ? gymDayKeys.current : gymDayKeys.previous;
    if (keys.has(dateKey)) continue;
    keys.add(dateKey);
    totals.gymDays++;
    if (isCurrent) {
      const week = Math.floor((session.date.getTime() - start.getTime()) / (7 * DAY_MS));
      weeklyGymDays[week]++;
    }
  }

  const startKey = utcDateString(start);
  const prevStartKey = utcDateString(prevStart);
  const prs = findWeightPRs(
    weightedSets.map((set) => ({
      exerciseId: set.exerciseLog.exercise.id,
      exerciseName: set.exerciseLog.exercise.name,
      weight: set.weight!,
      dateKey: utcDateString(set.exerciseLog.session.date),
    })),
  );
  for (const pr of prs) {
    if (pr.dateKey >= startKey) current.prs++;
    else if (pr.dateKey >= prevStartKey) previous.prs++;
  }

  // Most-trained lifts this period. Start and end are the best 1RM across the
  // first and last few days, so a single deload or light day doesn't skew them.
  const lifts = [...liftDays.entries()]
    .filter(([, lift]) => lift.days.size >= MIN_TREND_DAYS)
    .sort(([, a], [, b]) => b.days.size - a.days.size || b.sets - a.sets)
    .slice(0, TOP_LIFTS)
    .map(([exerciseId, lift]) => {
      const points = [...lift.days.entries()].map(([date, oneRepMax]) => ({
        date,
        oneRepMax: Math.round(oneRepMax * 10) / 10,
      }));
      const edge = Math.min(MAX_TREND_EDGE_DAYS, Math.max(1, Math.floor(points.length / 3)));
      const startValue = Math.max(...points.slice(0, edge).map((p) => p.oneRepMax));
      const endValue = Math.max(...points.slice(-edge).map((p) => p.oneRepMax));
      return {
        exerciseId,
        exerciseName: lift.name,
        sessions: points.length,
        start: startValue,
        end: endValue,
        points,
      };
    });

  const round = (t: PeriodTotals) => ({ ...t, volume: Math.round(t.volume) });

  return NextResponse.json({
    period: param,
    weeks,
    start: startKey,
    end: utcDateString(today),
    current: round(current),
    previous: round(previous),
    weeklyGymDays,
    lifts,
  });
}
