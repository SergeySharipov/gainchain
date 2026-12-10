import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail } from "@/lib/email";
import { TIMINGS } from "@/constants";

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();

    if (!email) {
      return NextResponse.json(
        { error: "Email is required." },
        { status: 400 },
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });

    // Always return success to avoid email enumeration
    if (!user) {
      return NextResponse.json({ success: true });
    }

    // Invalidate existing tokens for this user
    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });

    const token = crypto.randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + TIMINGS.PASSWORD_RESET_EXPIRES_MS);

    await prisma.passwordResetToken.create({
      data: { token, userId: user.id, expires },
    });

    const baseUrl = process.env.AUTH_URL ?? "http://localhost:3000";
    const resetUrl = `${baseUrl}/reset-password?token=${token}`;

    // A send failure only happens for registered emails, so reporting it would
    // reveal which emails have accounts. Log it and answer as for any email.
    try {
      await sendPasswordResetEmail(email, resetUrl);
    } catch (err) {
      console.error("[forgot-password] failed to send reset email", err);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    // Log the details server-side; never send internal errors to the client.
    console.error("[forgot-password]", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
