import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { parseDateOnlyUTC, utcDateString } from "@/lib/date";
import { isUniqueViolation } from "@/lib/prisma-errors";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { id } = await params;
  const { value, date } = await request.json();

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

  const existing = await prisma.bodyMeasurement.findUnique({ where: { id } });
  if (!existing || existing.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.bodyMeasurement.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
