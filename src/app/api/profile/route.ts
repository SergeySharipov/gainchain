import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isWeeklyTarget } from "@/lib/habit";
import { requireAuth } from "@/lib/auth-utils";

export async function GET() {
  const { error, userId } = await requireAuth();
  if (error) return error;

  const user = await prisma.user.findUnique({
    where: { id: userId! },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      dateOfBirth: true,
      heightCm: true,
      settings: true,
      createdAt: true,
    },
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
  const data: Record<string, unknown> = {};

  // Validate and whitelist each field
  if ("name" in body) {
    if (body.name !== null && typeof body.name !== "string") {
      return NextResponse.json(
        { error: "name must be a string" },
        { status: 400 }
      );
    }
    if (typeof body.name === "string" && body.name.length > 100) {
      return NextResponse.json(
        { error: "name must be 100 characters or fewer" },
        { status: 400 }
      );
    }
    data.name = body.name || null;
  }

  if ("dateOfBirth" in body) {
    if (body.dateOfBirth !== null) {
      const dob = new Date(body.dateOfBirth);
      if (isNaN(dob.getTime())) {
        return NextResponse.json(
          { error: "dateOfBirth must be a valid date" },
          { status: 400 }
        );
      }
      const now = new Date();
      const ageMs = now.getTime() - dob.getTime();
      const ageYears = ageMs / (1000 * 60 * 60 * 24 * 365.25);
      if (ageYears < 10 || ageYears > 120) {
        return NextResponse.json(
          { error: "dateOfBirth must correspond to an age between 10 and 120" },
          { status: 400 }
        );
      }
      data.dateOfBirth = dob;
    } else {
      data.dateOfBirth = null;
    }
  }

  if ("heightCm" in body) {
    if (body.heightCm !== null) {
      const h = Number(body.heightCm);
      if (isNaN(h) || h <= 0 || h > 300) {
        return NextResponse.json(
          { error: "heightCm must be a positive number up to 300" },
          { status: 400 }
        );
      }
      data.heightCm = h;
    } else {
      data.heightCm = null;
    }
  }

  if ("settings" in body) {
    if (typeof body.settings !== "object" || body.settings === null) {
      return NextResponse.json(
        { error: "settings must be a JSON object" },
        { status: 400 }
      );
    }
    if ("weeklyTarget" in body.settings && !isWeeklyTarget(body.settings.weeklyTarget)) {
      return NextResponse.json(
        { error: "weeklyTarget must be a whole number of days from 1 to 7" },
        { status: 400 }
      );
    }
    data.settings = body.settings;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json(
      { error: "No valid fields to update" },
      { status: 400 }
    );
  }

  const user = await prisma.user.update({
    where: { id: userId! },
    data,
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      dateOfBirth: true,
      heightCm: true,
      settings: true,
      createdAt: true,
    },
  });

  return NextResponse.json(user);
}
