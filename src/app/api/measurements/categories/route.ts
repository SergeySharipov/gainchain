import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

const DEFAULTS = [
  { key: "weight", label: "Weight", unit: "lb", color: "#00e5ff", sortOrder: 0 },
  { key: "biceps", label: "Biceps", unit: "cm", color: "#a78bfa", sortOrder: 1 },
  { key: "chest", label: "Chest", unit: "cm", color: "#f472b6", sortOrder: 2 },
  { key: "waist", label: "Waist", unit: "cm", color: "#34d399", sortOrder: 3 },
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

  const { key, label, unit, color } = await request.json();
  if (!key || !label || !unit || !color) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const count = await prisma.measurementCategory.count({ where: { userId: userId! } });

  const category = await prisma.measurementCategory.create({
    data: { userId: userId!, key, label, unit, color, sortOrder: count },
  });

  return NextResponse.json(category);
}
