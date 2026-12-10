import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import {
  diffDateOnlyDays,
  isDateOnly,
  parseDateOnlyUTC,
  requestToday,
  utcDateString,
} from "@/lib/date";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ exerciseId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { exerciseId } = await params;

  const beforeParam = req.nextUrl.searchParams.get("before");
  const referenceDate = isDateOnly(beforeParam) ? beforeParam : requestToday(req);
  const cutoff = parseDateOnlyUTC(referenceDate);

  const log = await prisma.exerciseLog.findFirst({
    where: {
      exerciseId,
      session: {
        userId: userId!,
        date: { lt: cutoff },
      },
      sets: { some: {} },
    },
    include: {
      sets: { orderBy: { setNumber: "asc" } },
      session: { select: { date: true } },
    },
    orderBy: {
      session: { date: "desc" },
    },
  });

  if (!log) {
    return NextResponse.json(null);
  }

  const sessionDate = log.session.date;
  const sessionDay = utcDateString(sessionDate);
  const daysAgo = diffDateOnlyDays(sessionDay, referenceDate);

  return NextResponse.json({
    date: sessionDay,
    daysAgo,
    sets: log.sets,
  });
}
