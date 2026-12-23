import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { parseDateOnlyUTC, utcDateString } from "@/lib/date";
import { isUniqueViolation } from "@/lib/prisma-errors";
import { dateOnly, measurementValue, parseBody } from "@/lib/request-body";

const editMeasurementSchema = z.object({
  value: measurementValue.optional(),
  date: dateOnly.optional(),
});

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { id } = await params;
  const { data, error: invalid } = await parseBody(request, editMeasurementSchema);
  if (invalid) return invalid;
  const { value, date } = data;

  const existing = await prisma.bodyMeasurement.findUnique({ where: { id } });
  if (!existing || existing.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let row;
  try {
    row = await prisma.bodyMeasurement.update({
      where: { id },
      data: {
        ...(value != null ? { value } : {}),
        ...(date ? { date: parseDateOnlyUTC(date) } : {}),
      },
    });
  } catch (e) {
    // One entry per measurement per day: moving this one onto a day that
    // already has an entry would need to overwrite that one.
    if (!isUniqueViolation(e)) throw e;
    return NextResponse.json(
      { error: "There's already an entry on that date. Edit that one instead." },
      { status: 409 },
    );
  }

  return NextResponse.json({
    id: row.id,
    date: utcDateString(row.date),
    value: row.value,
    unit: row.unit,
  });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { id } = await params;

  // One step, so of two deletes at once (one sent as the page closed, one after
  // the reload) the later finds nothing instead of failing.
  const { count } = await prisma.bodyMeasurement.deleteMany({ where: { id, userId } });
  if (count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
