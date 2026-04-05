import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { ALL_MUSCLE_GROUPS } from "@/lib/muscle-groups";
import { type MuscleGroup } from "@prisma/client";

const VALID_MUSCLE_GROUPS = new Set<string>(ALL_MUSCLE_GROUPS);

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  const muscleGroup = req.nextUrl.searchParams.get("muscleGroup");

  if (muscleGroup && !VALID_MUSCLE_GROUPS.has(muscleGroup)) {
    return NextResponse.json(
      { error: "Invalid muscle group" },
      { status: 400 }
    );
  }

  const exercises = await prisma.exercise.findMany({
    where: muscleGroup
      ? { muscleGroup: muscleGroup as MuscleGroup }
      : undefined,
    orderBy: { name: "asc" },
  });

  return NextResponse.json(exercises);
}
