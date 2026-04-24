import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { localDateString, parseDateOnlyUTC, utcDayRange } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const dateParam = req.nextUrl.searchParams.get("date");
  const dayKey = dateParam ?? localDateString(new Date());
  const { start, end } = utcDayRange(dayKey);

  const session = await prisma.workoutSession.findFirst({
    where: {
      userId: userId!,
      date: { gte: start, lte: end },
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

  const dayKey = dateParam ?? localDateString(new Date());
  const targetDate = parseDateOnlyUTC(dayKey);
  const { start, end } = utcDayRange(dayKey);

  // Return existing session if one exists for the target day
  const existing = await prisma.workoutSession.findFirst({
    where: {
      userId: userId!,
      date: { gte: start, lte: end },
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
    data: { userId: userId!, date: targetDate },
    include: {
      exerciseLogs: {
        include: { exercise: true, sets: true },
      },
    },
  });

  // Record gym day
  const dateOnly = targetDate;
  await prisma.gymDay.upsert({
    where: { userId_date: { userId: userId!, date: dateOnly } },
    update: {},
    create: { userId: userId!, date: dateOnly },
  });

  return NextResponse.json(session, { status: 201 });
}
