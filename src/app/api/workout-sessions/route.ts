import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { utcDateString, utcDayRange } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const dateParam = req.nextUrl.searchParams.get("date");
  const dayKey = dateParam ?? utcDateString(new Date());
  const { start: startOfDay, end: endOfDay } = utcDayRange(dayKey);

  const session = await prisma.workoutSession.findFirst({
    where: {
      userId: userId!,
      date: { gte: startOfDay, lte: endOfDay },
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

  const dayKey = dateParam ?? utcDateString(new Date());
  const { start: startOfDay, end: endOfDay } = utcDayRange(dayKey);

  // Return existing session if one exists for the target day
  const existing = await prisma.workoutSession.findFirst({
    where: {
      userId: userId!,
      date: { gte: startOfDay, lte: endOfDay },
    },
    include: {
      exerciseLogs: {
        include: { exercise: true, sets: { orderBy: { setNumber: "asc" } } },
        orderBy: { order: "asc" },
      },
    },
  });

  if (existing) return NextResponse.json(existing);

  const session = await prisma.workoutSession.create({
    data: { userId: userId!, date: startOfDay },
    include: {
      exerciseLogs: {
        include: { exercise: true, sets: true },
      },
    },
  });

  // Record gym day
  const dateOnly = startOfDay;
  await prisma.gymDay.upsert({
    where: { userId_date: { userId: userId!, date: dateOnly } },
    update: {},
    create: { userId: userId!, date: dateOnly },
  });

  return NextResponse.json(session, { status: 201 });
}
