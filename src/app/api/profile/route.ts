import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const user = await prisma.user.findUnique({
    where: { id: userId! },
    include: { achievements: true },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json(user);
}

export async function PATCH(req: NextRequest) {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const body = await req.json();
  const allowedFields = ["name", "age", "weightKg", "heightCm", "settings"];
  const data: Record<string, unknown> = {};

  for (const key of allowedFields) {
    if (key in body) data[key] = body[key];
  }

  const user = await prisma.user.update({
    where: { id: userId! },
    data,
  });

  return NextResponse.json(user);
}
