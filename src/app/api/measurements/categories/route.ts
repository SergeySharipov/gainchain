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

/** Empty until a new user has picked what to track; see ./setup. */
export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const categories = await prisma.measurementCategory.findMany({
    where: { userId: userId! },
    orderBy: { sortOrder: "asc" },
  });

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
