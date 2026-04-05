import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { MUSCLE_TARGETS, ALL_MUSCLE_GROUPS } from "@/lib/muscle-groups";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  startOfWeek.setHours(0, 0, 0, 0);

  const sessions = await prisma.workoutSession.findMany({
    where: {
      userId: userId!,
      date: { gte: startOfWeek },
    },
    include: {
      exerciseLogs: {
        include: {
          exercise: true,
          sets: true,
        },
      },
    },
  });

  const volumeByGroup: Record<string, { sets: number; volume: number }> = {};
  ALL_MUSCLE_GROUPS.forEach((g) => {
    volumeByGroup[g] = { sets: 0, volume: 0 };
  });

  sessions.forEach((session) => {
    session.exerciseLogs.forEach((log) => {
      const group = log.exercise.muscleGroup;
      if (volumeByGroup[group]) {
        const completedSets = log.sets.filter((s) => s.completed);
        volumeByGroup[group].sets += completedSets.length;
        volumeByGroup[group].volume += completedSets.reduce(
          (acc, s) => acc + (s.weight ?? 0) * (s.reps ?? 0),
          0
        );
      }
    });
  });

  const data = ALL_MUSCLE_GROUPS.map((group) => {
    const target = MUSCLE_TARGETS[group];
    const sets = volumeByGroup[group].sets;
    return {
      muscleGroup: group,
      sets,
      volume: Math.round(volumeByGroup[group].volume),
      target,
      percentage: target > 0 ? Math.round((sets / target) * 100) : 0,
    };
  });

  return NextResponse.json(data);
}
