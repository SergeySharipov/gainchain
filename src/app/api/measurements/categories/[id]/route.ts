import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { id } = await params;
  const { label, unit, gainDirection } = await request.json();

  const existing = await prisma.measurementCategory.findUnique({ where: { id } });
  if (!existing || existing.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const validGainDirections = ["good", "bad", "neutral"];
  const updated = await prisma.measurementCategory.update({
    where: { id },
    data: {
      ...(label ? { label } : {}),
      ...(unit ? { unit } : {}),
      ...(gainDirection && validGainDirections.includes(gainDirection) ? { gainDirection } : {}),
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { id } = await params;

  const existing = await prisma.measurementCategory.findUnique({ where: { id } });
  if (!existing || existing.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.measurementCategory.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
