import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

// Epley 1RM formula
function estimateOneRepMax(weight: number, reps: number): number {
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 100) / 100;
}

type Period = "all" | "year" | "6months" | "3months" | "30days";

function getStartDate(period: Period): Date | null {
  const now = new Date();
  switch (period) {
    case "year":
      return new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    case "6months":
      return new Date(now.getFullYear(), now.getMonth() - 6, now.getDate());
    case "3months":
      return new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());
    case "30days":
      return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30);
    default:
      return null;
  }
}

export async function GET(request: Request) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const exerciseId = searchParams.get("exerciseId");
  const period = (searchParams.get("period") ?? "year") as Period;

  if (!exerciseId) {
    return NextResponse.json({ error: "exerciseId required" }, { status: 400 });
  }

  const startDate = getStartDate(period);

  const sets = await prisma.exerciseSet.findMany({
    where: {
      completed: true,
      weight: { gt: 0 },
      reps: { gt: 0 },
      exerciseLog: {
        exerciseId,
        session: {
          userId: userId!,
          ...(startDate ? { date: { gte: startDate } } : {}),
        },
      },
    },
    include: {
      exerciseLog: {
        include: {
          session: { select: { date: true } },
        },
      },
    },
    orderBy: { exerciseLog: { session: { date: "asc" } } },
  });

  // Group by session date
  type SessionData = {
    date: string;
    sets: { weight: number; reps: number }[];
  };
  const sessionMap = new Map<string, SessionData>();

  for (const set of sets) {
    const dateKey = set.exerciseLog.session.date.toISOString().split("T")[0];
    if (!sessionMap.has(dateKey)) {
      sessionMap.set(dateKey, { date: dateKey, sets: [] });
    }
    sessionMap.get(dateKey)!.sets.push({ weight: set.weight!, reps: set.reps! });
  }

  // Build chart data points per session
  const chartData = Array.from(sessionMap.values()).map(({ date, sets }) => {
    const oneRepMaxes = sets.map((s) => estimateOneRepMax(s.weight, s.reps));
    const volume = sets.reduce((sum, s) => sum + s.weight * s.reps, 0);
    const maxWeight = Math.max(...sets.map((s) => s.weight));
    const maxReps = Math.max(...sets.map((s) => s.reps));
    const totalSets = sets.length;
    const totalReps = sets.reduce((sum, s) => sum + s.reps, 0);
    const oneRepMax = Math.max(...oneRepMaxes);

    return { date, oneRepMax, volume, maxWeight, maxReps, totalSets, totalReps };
  });

  // Summary stats (all time, not filtered by period)
  const allSets = await prisma.exerciseSet.findMany({
    where: {
      completed: true,
      weight: { gt: 0 },
      reps: { gt: 0 },
      exerciseLog: {
        exerciseId,
        session: { userId: userId! },
      },
    },
    include: {
      exerciseLog: {
        include: {
          session: { select: { date: true } },
        },
      },
    },
  });

  let summaryMaxOneRepMax = { value: 0, date: "" };
  let summaryMaxVolume = { value: 0, date: "" };
  let summaryMaxWeight = { value: 0, date: "" };
  let summaryMaxReps = { value: 0, date: "" };

  // Group all sets by session for volume calculation
  const allSessionMap = new Map<string, { date: string; sets: { weight: number; reps: number }[] }>();
  for (const set of allSets) {
    const dateKey = set.exerciseLog.session.date.toISOString().split("T")[0];
    if (!allSessionMap.has(dateKey)) {
      allSessionMap.set(dateKey, { date: dateKey, sets: [] });
    }
    allSessionMap.get(dateKey)!.sets.push({ weight: set.weight!, reps: set.reps! });
  }

  for (const { date, sets } of allSessionMap.values()) {
    const volume = sets.reduce((sum, s) => sum + s.weight * s.reps, 0);
    if (volume > summaryMaxVolume.value) summaryMaxVolume = { value: Math.round(volume), date };

    for (const s of sets) {
      const orm = estimateOneRepMax(s.weight, s.reps);
      if (orm > summaryMaxOneRepMax.value) summaryMaxOneRepMax = { value: orm, date };
      if (s.weight > summaryMaxWeight.value) summaryMaxWeight = { value: s.weight, date };
      if (s.reps > summaryMaxReps.value) summaryMaxReps = { value: s.reps, date };
    }
  }

  return NextResponse.json({
    chartData,
    summary: {
      maxOneRepMax: summaryMaxOneRepMax,
      maxVolume: summaryMaxVolume,
      maxWeight: summaryMaxWeight,
      maxReps: summaryMaxReps,
    },
  });
}
