import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const rows = await prisma.bodyMeasurement.findMany({
    where: { userId: userId! },
    orderBy: { date: "asc" },
  });

  // Group by type, sorted by date asc
  const grouped: Record<string, { date: string; value: number; unit: string }[]> = {};

  for (const row of rows) {
    if (!grouped[row.type]) grouped[row.type] = [];
    grouped[row.type].push({
      date: row.date.toISOString().split("T")[0],
      value: row.value,
      unit: row.unit,
    });
  }

  return NextResponse.json(grouped);
}
