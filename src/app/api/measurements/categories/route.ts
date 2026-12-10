import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import {
  categoryLabel,
  gainDirection,
  measurementKey,
  measurementUnit,
  parseBody,
} from "@/lib/request-body";

const createCategorySchema = z.object({
  key: measurementKey,
  label: categoryLabel,
  unit: measurementUnit,
  gainDirection,
});

const DEFAULTS = [
  { key: "weight", label: "Weight", unit: "lb", sortOrder: 0, gainDirection: "neutral" },
  { key: "biceps", label: "Biceps", unit: "cm", sortOrder: 1, gainDirection: "good" },
  { key: "chest", label: "Chest", unit: "cm", sortOrder: 2, gainDirection: "good" },
  { key: "waist", label: "Waist", unit: "cm", sortOrder: 3, gainDirection: "bad" },
];

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  let categories = await prisma.measurementCategory.findMany({
    where: { userId: userId! },
    orderBy: { sortOrder: "asc" },
  });

  // Seed defaults on first visit
  if (categories.length === 0) {
    await prisma.measurementCategory.createMany({
      data: DEFAULTS.map((d) => ({ ...d, userId: userId! })),
    });
    categories = await prisma.measurementCategory.findMany({
      where: { userId: userId! },
      orderBy: { sortOrder: "asc" },
    });
  }

  return NextResponse.json(categories);
}

export async function POST(request: Request) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { data, error: invalid } = await parseBody(request, createCategorySchema);
  if (invalid) return invalid;
  const { key, label, unit } = data;

  const last = await prisma.measurementCategory.findFirst({
    where: { userId: userId! },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });
  const nextSortOrder = (last?.sortOrder ?? -1) + 1;

  const category = await prisma.measurementCategory.create({
    data: {
      userId: userId!,
      key,
      label,
      unit,
      sortOrder: nextSortOrder,
      gainDirection: data.gainDirection ?? "neutral",
    },
  });

  return NextResponse.json(category);
}
