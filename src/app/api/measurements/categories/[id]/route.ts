import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { WEIGHT_KEY } from "@/lib/measurement-presets";
import { categoryLabel, gainDirection, measurementUnit, parseBody } from "@/lib/request-body";

// An empty label or unit leaves it as it is.
const editCategorySchema = z.object({
  label: z.union([categoryLabel, z.literal("")]).optional(),
  unit: z.union([measurementUnit, z.literal("")]).optional(),
  gainDirection,
});

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { id } = await params;
  const { data, error: invalid } = await parseBody(request, editCategorySchema);
  if (invalid) return invalid;
  const { label, unit, gainDirection } = data;

  const existing = await prisma.measurementCategory.findUnique({ where: { id } });
  if (!existing || existing.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updated = await prisma.measurementCategory.update({
    where: { id },
    data: {
      ...(label ? { label } : {}),
      ...(unit ? { unit } : {}),
      ...(gainDirection ? { gainDirection } : {}),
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

  if (existing.key === WEIGHT_KEY) {
    return NextResponse.json({ error: "Weight can't be removed" }, { status: 400 });
  }

  // A category's entries and goals are keyed by its key, not linked to it,
  // so they go with it here. Left behind, the goals would show the raw key
  // and the entries would come back under a new category with the same key.
  await prisma.$transaction([
    prisma.bodyMeasurement.deleteMany({ where: { userId: userId!, type: existing.key } }),
    prisma.goal.deleteMany({ where: { userId: userId!, measurementKey: existing.key } }),
    prisma.measurementCategory.delete({ where: { id } }),
  ]);
  return NextResponse.json({ ok: true });
}
