import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { id } = await params;
  const { value, date } = await request.json();

  const existing = await prisma.bodyMeasurement.findUnique({ where: { id } });
  if (!existing || existing.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const row = await prisma.bodyMeasurement.update({
    where: { id },
    data: {
      ...(value != null ? { value } : {}),
      ...(date ? { date: new Date(date) } : {}),
    },
  });

  return NextResponse.json({
    id: row.id,
    date: row.date.toISOString().split("T")[0],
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
