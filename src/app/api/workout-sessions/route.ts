import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { isDateOnly, parseDateOnlyUTC, requestToday } from "@/lib/date";
import { isUniqueViolation } from "@/lib/prisma-errors";

const sessionInclude = {
  exerciseLogs: {
    include: { exercise: true, sets: { orderBy: { setNumber: "asc" } } },
    orderBy: { order: "asc" },
  },
} as const;

/** The day a request is about: its `date` if valid, otherwise the user's today; null if `date` is malformed. */
function requestDay(req: NextRequest, dateParam: unknown): Date | null {
  if (dateParam == null) return parseDateOnlyUTC(requestToday(req));
  return isDateOnly(dateParam) ? parseDateOnlyUTC(dateParam) : null;
}

const invalidDate = () => NextResponse.json({ error: "date must be YYYY-MM-DD" }, { status: 400 });

export async function GET(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const targetDate = requestDay(req, req.nextUrl.searchParams.get("date"));
  if (!targetDate) return invalidDate();

  const session = await prisma.workoutSession.findFirst({
    where: {
      userId,
      date: targetDate,
    },
    include: sessionInclude,
  });

  return NextResponse.json(session);
}

export async function POST(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const attended = typeof body.attended === "boolean" ? body.attended : undefined;

  const targetDate = requestDay(req, body.date);
  if (!targetDate) return invalidDate();

  // A future day can be planned, but nobody has trained on it yet.
  if (attended && targetDate > parseDateOnlyUTC(requestToday(req))) {
    return NextResponse.json({ error: "A future day can't be a gym day" }, { status: 400 });
  }

  const where = { userId, date: targetDate };

  // Return existing session if one exists for the target day
  let existing = await prisma.workoutSession.findFirst({ where, include: sessionInclude });

  if (!existing) {
    try {
      const session = await prisma.workoutSession.create({
        data: { ...where, attended: attended ?? false },
        include: sessionInclude,
      });
      return NextResponse.json(session, { status: 201 });
    } catch (err) {
      // Another request created this day's session first (one per user and
      // day): carry on with that one.
      if (!isUniqueViolation(err)) throw err;
      existing = await prisma.workoutSession.findFirst({ where, include: sessionInclude });
      if (!existing) throw err;
    }
  }

  if (attended === undefined || existing.attended === attended) {
    return NextResponse.json(existing);
  }
  const updated = await prisma.workoutSession.update({
    where: { id: existing.id },
    data: { attended },
    include: sessionInclude,
  });
  return NextResponse.json(updated);
}
