import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { parseDateOnlyUTC, utcDateString } from "@/lib/utils";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ exerciseId: string }> }
) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { exerciseId } = await params;

  const beforeParam = req.nextUrl.searchParams.get("before");
  const cutoff = beforeParam
    ? parseDateOnlyUTC(beforeParam)
    : parseDateOnlyUTC(utcDateString(new Date()));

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
  const sessionDay = parseDateOnlyUTC(utcDateString(sessionDate));
  const now = parseDateOnlyUTC(utcDateString(new Date()));
  const daysAgo = Math.round(
    (now.getTime() - sessionDay.getTime()) / (1000 * 60 * 60 * 24)
  );

  return NextResponse.json({
    date: sessionDate,
    daysAgo,
    sets: log.sets,
  });
}
