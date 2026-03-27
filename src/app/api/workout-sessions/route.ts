import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const dateParam = req.nextUrl.searchParams.get("date");
  const date = dateParam ? new Date(dateParam) : new Date();

  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);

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

export async function POST() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endOfDay = new Date(today);
  endOfDay.setHours(23, 59, 59, 999);

  // Return existing session if one exists for today
  const existing = await prisma.workoutSession.findFirst({
    where: {
      userId: userId!,
      date: { gte: today, lte: endOfDay },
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
    data: { userId: userId! },
    include: {
      exerciseLogs: {
        include: { exercise: true, sets: true },
      },
    },
  });

  // Record gym day
  const dateOnly = new Date(today.toISOString().split("T")[0]);
  await prisma.gymDay.upsert({
    where: { userId_date: { userId: userId!, date: dateOnly } },
    update: {},
    create: { userId: userId!, date: dateOnly },
  });

  return NextResponse.json(session, { status: 201 });
}
