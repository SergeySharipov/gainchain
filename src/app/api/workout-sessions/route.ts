import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { localDateString, parseDateOnlyUTC } from "@/lib/date";

export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const dateParam = req.nextUrl.searchParams.get("date");
  const dayKey = dateParam ?? localDateString(new Date());
  const targetDate = parseDateOnlyUTC(dayKey);

  const session = await prisma.workoutSession.findFirst({
    where: {
      userId: userId!,
      date: targetDate,
    },
    include: {
      exerciseLogs: {
        include: {
          exercise: true,
          sets: { orderBy: { setNumber: "asc" } },
        },
        orderBy: { order: "asc" },
      },
    },
    orderBy: { date: "desc" },
  });

  return NextResponse.json(session);
}

export async function POST(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const dateParam = body.date as string | undefined;
  const attended = typeof body.attended === "boolean" ? body.attended : undefined;

  const dayKey = dateParam ?? localDateString(new Date());
  const targetDate = parseDateOnlyUTC(dayKey);

  // Return existing session if one exists for the target day
  const existing = await prisma.workoutSession.findFirst({
    where: {
      userId: userId!,
      date: targetDate,
    },
    include: {
      exerciseLogs: {
        include: { exercise: true, sets: { orderBy: { setNumber: "asc" } } },
        orderBy: { order: "asc" },
      },
    },
  });

  if (existing) {
    if (attended === undefined || existing.attended === attended) {
      return NextResponse.json(existing);
    }
    const updated = await prisma.workoutSession.update({
      where: { id: existing.id },
      data: { attended },
      include: {
        exerciseLogs: {
          include: { exercise: true, sets: { orderBy: { setNumber: "asc" } } },
          orderBy: { order: "asc" },
        },
      },
    });
    return NextResponse.json(updated);
  }

  const session = await prisma.workoutSession.create({
    data: { userId: userId!, date: targetDate, attended: attended ?? false },
    include: {
      exerciseLogs: {
        include: { exercise: true, sets: true },
      },
    },
  });

  return NextResponse.json(session, { status: 201 });
}
