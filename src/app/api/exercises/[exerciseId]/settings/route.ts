import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { allowsStartingWeight } from "@/lib/load-type";
import { parseBody, setWeight } from "@/lib/request-body";

type Ctx = { params: Promise<{ exerciseId: string }> };

const MAX_NOTE_LENGTH = 1000;

const settingsSchema = z
  .object({
    startingWeight: setWeight.optional(),
    // Longer notes are cut to fit rather than refused; an empty one clears it.
    note: z
      .string()
      .nullable()
      .transform((note) => note?.trim().slice(0, MAX_NOTE_LENGTH) || null)
      .optional(),
  })
  .refine((body) => body.startingWeight !== undefined || body.note !== undefined, {
    message: "startingWeight or note is required",
  });

const shown = { startingWeight: true, note: true } as const;

/** The user's own setup for an exercise; an exercise they never set up has none. */
export async function GET(_req: Request, { params }: Ctx) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { exerciseId } = await params;
  const setting = await prisma.userExerciseSetting.findUnique({
    where: { userId_exerciseId: { userId, exerciseId } },
    select: shown,
  });

  return NextResponse.json(setting ?? { startingWeight: 0, note: null });
}

/** Saves the fields sent and leaves the others as they are. */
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
  const { startingWeight, note } = input;

  if (startingWeight && !allowsStartingWeight(exercise.loadType)) {
    return NextResponse.json(
      { error: "startingWeight: only a bar or machine has one" },
      { status: 400 },
    );
  }

  // Prisma leaves out a field that is undefined.
  const saved = await prisma.userExerciseSetting.upsert({
    where: { userId_exerciseId: { userId, exerciseId } },
    create: { userId, exerciseId, startingWeight, note },
    update: { startingWeight, note },
    select: shown,
  });

  return NextResponse.json(saved);
}
