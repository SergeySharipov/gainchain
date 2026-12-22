import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { reportError } from "@/lib/report-error";
import { hashResetToken } from "@/lib/reset-token";

export async function POST(req: NextRequest) {
  try {
    const { token, password } = await req.json();

    if (!token || typeof token !== "string") {
      return NextResponse.json(
        { error: "Reset token is missing." },
        { status: 400 }
      );
    }
    if (!password || typeof password !== "string" || password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 }
      );
    }
    if (password.length > 128) {
      return NextResponse.json(
        { error: "Password must be 128 characters or fewer." },
        { status: 400 }
      );
    }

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
