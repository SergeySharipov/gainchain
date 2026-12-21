import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";
import {
  LENGTH_UNITS,
  MEASUREMENT_PRESETS,
  presetUnit,
  WEIGHT_KEY,
  WEIGHT_UNITS,
} from "@/lib/measurement-presets";
import { measurementKey, parseBody } from "@/lib/request-body";

const setupSchema = z.object({
  keys: z.array(measurementKey).max(MEASUREMENT_PRESETS.length),
  weightUnit: z.enum(WEIGHT_UNITS),
  lengthUnit: z.enum(LENGTH_UNITS),
});

/** Creates the ready-made categories a new user picked on Body. Weight always comes along. */
export async function POST(request: Request) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const { data, error: invalid } = await parseBody(request, setupSchema);
  if (invalid) return invalid;

  const units = { weight: data.weightUnit, length: data.lengthUnit };
  const picked = MEASUREMENT_PRESETS.filter((p) => p.key === WEIGHT_KEY || data.keys.includes(p.key));

  // Skipping duplicates keeps a double tap or a second device from failing.
  await prisma.measurementCategory.createMany({
    data: picked.map((p, sortOrder) => ({
      userId: userId!,
      key: p.key,
      label: p.label,
      unit: presetUnit(p, units),
      gainDirection: p.gainDirection,
      sortOrder,
    })),
    skipDuplicates: true,
  });

  return NextResponse.json({ ok: true });
}
