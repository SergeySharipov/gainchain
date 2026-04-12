import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

const DEFAULTS = [
  { key: "weight", label: "Weight", unit: "lb", sortOrder: 0 },
  { key: "biceps", label: "Biceps", unit: "cm", sortOrder: 1 },
  { key: "chest", label: "Chest", unit: "cm", sortOrder: 2 },
  { key: "waist", label: "Waist", unit: "cm", sortOrder: 3 },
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

  const { key, label, unit } = await request.json();
  if (!key || !label || !unit) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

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
    },
  });

  return NextResponse.json(category);
}
