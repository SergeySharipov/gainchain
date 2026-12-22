import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { reportError } from "@/lib/report-error";
import { newPassword, parseBody } from "@/lib/request-body";
import { hashResetToken } from "@/lib/reset-token";

const TOKEN_MISSING = "Reset token is missing.";

const resetSchema = z.object({
  token: z.string(TOKEN_MISSING).min(1, TOKEN_MISSING),
  password: newPassword,
});

export async function POST(req: NextRequest) {
  try {
    const { data, error } = await parseBody(req, resetSchema, { nameField: false });
    if (error) return error;
    const { token, password } = data;

    const limited = await rateLimit("RESET_PASSWORD", clientIp(req));
    if (limited) return limited;

    const tokenHash = hashResetToken(token);
    const record = await prisma.passwordResetToken.findUnique({
      where: { token: tokenHash },
    });

    if (!record || record.expires < new Date()) {
      // Clean up expired token if it exists
      if (record) {
        await prisma.passwordResetToken
          .delete({ where: { token: tokenHash } })
          .catch(() => {});
      }
      return NextResponse.json(
        { error: "This reset link is invalid or has expired." },
        { status: 400 }
      );
    }

    const hashed = await bcrypt.hash(password, 12);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        // Sessions signed in before this moment stop working (see requireAuth),
        // so a reset also locks out anyone using an old login.
        data: { password: hashed, passwordChangedAt: new Date() },
      }),
      prisma.passwordResetToken.deleteMany({
        where: { userId: record.userId },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[reset-password]", err);
    reportError(err, "reset-password");
    return NextResponse.json(
      { error: "Something went wrong." },
      { status: 500 }
    );
  }
}
