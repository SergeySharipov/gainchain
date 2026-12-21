import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { allowsStartingWeight } from "@/lib/load-type";
import { parseBody, setWeight } from "@/lib/request-body";

type Ctx = { params: Promise<{ exerciseId: string }> };

const settingsSchema = z.object({ startingWeight: setWeight });

/** The user's own setup for an exercise; an exercise they never set up has none. */
export async function GET(_req: Request, { params }: Ctx) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { exerciseId } = await params;
  const setting = await prisma.userExerciseSetting.findUnique({
    where: { userId_exerciseId: { userId: userId!, exerciseId } },
    select: { startingWeight: true },
  });

  return NextResponse.json({ startingWeight: setting?.startingWeight ?? 0 });
}

export async function PUT(req: Request, { params }: Ctx) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { exerciseId } = await params;
  const exercise = await prisma.exercise.findUnique({
    where: { id: exerciseId },
    select: { loadType: true },
  });
  if (!exercise) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data: input, error: invalid } = await parseBody(req, settingsSchema);
  if (invalid) return invalid;
  const { startingWeight } = input;

  if (startingWeight > 0 && !allowsStartingWeight(exercise.loadType)) {
    return NextResponse.json(
      { error: "startingWeight: only a bar or machine has one" },
      { status: 400 },
    );
  }

  await prisma.userExerciseSetting.upsert({
    where: { userId_exerciseId: { userId: userId!, exerciseId } },
    create: { userId: userId!, exerciseId, startingWeight },
    update: { startingWeight },
  });

  return NextResponse.json({ startingWeight });
}
