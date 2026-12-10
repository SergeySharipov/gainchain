import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { parseDateOnlyUTC, utcDateString } from "@/lib/date";
import { dateOnly, measurementKey, measurementUnit, measurementValue, parseBody } from "@/lib/request-body";

const logMeasurementSchema = z.object({
  type: measurementKey,
  value: measurementValue,
  unit: measurementUnit,
  date: dateOnly,
});

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const rows = await prisma.bodyMeasurement.findMany({
    where: { userId: userId! },
    orderBy: { date: "asc" },
  });

  const grouped: Record<string, { id: string; date: string; value: number; unit: string }[]> = {};

  for (const row of rows) {
    if (!grouped[row.type]) grouped[row.type] = [];
    grouped[row.type].push({
      id: row.id,
      date: utcDateString(row.date),
      value: row.value,
      unit: row.unit,
    });
  }

  return NextResponse.json(grouped);
}

export async function POST(request: Request) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { data, error: invalid } = await parseBody(request, logMeasurementSchema);
  if (invalid) return invalid;
  const { type, value, unit, date } = data;

  const row = await prisma.bodyMeasurement.upsert({
    where: { userId_type_date: { userId: userId!, type, date: parseDateOnlyUTC(date) } },
    update: { value, unit },
    create: { userId: userId!, type, value, unit, date: parseDateOnlyUTC(date) },
  });

  return NextResponse.json({
    id: row.id,
    date: utcDateString(row.date),
    value: row.value,
    unit: row.unit,
  });
}
