import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  const muscleGroup = req.nextUrl.searchParams.get("muscleGroup");

  const exercises = await prisma.exercise.findMany({
    where: muscleGroup ? { muscleGroup: muscleGroup as any } : undefined,
    orderBy: { name: "asc" },
  });

  return NextResponse.json(exercises);
}
