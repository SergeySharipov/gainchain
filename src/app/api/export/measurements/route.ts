import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import { csvResponse, toCsv } from "@/lib/csv";
import { utcDateString } from "@/lib/date";

/** Every body measurement, oldest first, under the name the user gave its category. */
export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const [measurements, categories] = await Promise.all([
    prisma.bodyMeasurement.findMany({
      where: { userId },
      orderBy: [{ date: "asc" }, { type: "asc" }],
      select: { date: true, type: true, value: true, unit: true },
    }),
    prisma.measurementCategory.findMany({ where: { userId }, select: { key: true, label: true } }),
  ]);
  const labels = new Map(categories.map((c) => [c.key, c.label]));

  const rows = measurements.map((m) => [
    utcDateString(m.date),
    labels.get(m.type) ?? m.type,
    m.value,
    m.unit,
  ]);

  return csvResponse(toCsv(["Date", "Measurement", "Value", "Unit"], rows), "gainchain-measurements.csv");
}
