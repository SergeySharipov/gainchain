import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail } from "@/lib/email";
import { normalizeEmail } from "@/lib/normalize-email";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { reportError } from "@/lib/report-error";
import { parseBody } from "@/lib/request-body";
import { hashResetToken } from "@/lib/reset-token";
import { TIMINGS } from "@/constants";

const EMAIL_REQUIRED = "Email is required.";

const forgotSchema = z.object({
  email: z.string(EMAIL_REQUIRED).trim().min(1, EMAIL_REQUIRED),
});

export async function POST(req: NextRequest) {
  try {
    const { data, error } = await parseBody(req, forgotSchema, { nameField: false });
    if (error) return error;

    // Counted for any email, registered or not, so a 429 reveals nothing either.
    const normalizedEmail = normalizeEmail(data.email);
    const limited =
      (await rateLimit("FORGOT_PASSWORD_IP", clientIp(req))) ??
      (await rateLimit("FORGOT_PASSWORD_EMAIL", normalizedEmail));
    if (limited) return limited;

    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    // Always return success to avoid email enumeration
    if (!user) {
      return NextResponse.json({ success: true });
    }

    // Invalidate existing tokens for this user
    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });

    const token = crypto.randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + TIMINGS.PASSWORD_RESET_EXPIRES_MS);

    await prisma.passwordResetToken.create({
      data: { token: hashResetToken(token), userId: user.id, expires },
    });

    const baseUrl = process.env.AUTH_URL ?? "http://localhost:3000";
    const resetUrl = `${baseUrl}/reset-password?token=${token}`;

    // A send failure only happens for registered emails, so reporting it would
    // reveal which emails have accounts. Log it and answer as for any email.
    try {
      await sendPasswordResetEmail(user.email, resetUrl);
    } catch (err) {
      console.error("[forgot-password] failed to send reset email", err);
      reportError(err, "reset-email");
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    // Log the details server-side; never send internal errors to the client.
    console.error("[forgot-password]", err);
    reportError(err, "forgot-password");
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
