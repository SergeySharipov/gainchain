import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { encode } from "next-auth/jwt";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available" }, { status: 403 });
  }

  // Create or get dev user
  const user = await prisma.user.upsert({
    where: { email: "dev@gainchain.local" },
    update: {},
    create: {
      email: "dev@gainchain.local",
      name: "Dev Athlete",
      age: 29,
      weightKg: 67,
      heightCm: 173,
      totalBTC: 347,
    },
  });

  // Create JWT token manually
  const token = await encode({
    token: {
      sub: user.id,
      id: user.id,
      name: user.name,
      email: user.email,
    },
    secret: process.env.AUTH_SECRET!,
    salt: "authjs.session-token",
  });

  const response = NextResponse.redirect(new URL("/workout", "http://localhost:3000"));
  response.cookies.set("authjs.session-token", token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });

  return response;
}
