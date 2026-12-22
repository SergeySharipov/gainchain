import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { VALIDATION } from "@/constants";
import { prisma } from "@/lib/prisma";
import { normalizeEmail } from "@/lib/normalize-email";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { reportError } from "@/lib/report-error";
import { newPassword, parseBody } from "@/lib/request-body";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const REQUIRED = "Email and password are required.";
const INVALID_EMAIL = "Please provide a valid email address.";

const signUpSchema = z.object({
  email: z
    .string({ error: (issue) => (issue.input == null ? REQUIRED : INVALID_EMAIL) })
    .min(1, REQUIRED)
    .regex(EMAIL_REGEX, INVALID_EMAIL)
    .max(255, "Email must be 255 characters or fewer."),
  password: z.string(REQUIRED).min(1, REQUIRED).pipe(newPassword),
  name: z
    .string("Name must be text.")
    .max(
      VALIDATION.NAME_MAX_LENGTH,
      `Name must be ${VALIDATION.NAME_MAX_LENGTH} characters or fewer.`,
    )
    .nullish(),
  acceptedTerms: z.literal(
    true,
    "Please confirm that you are 18 or older and agree to the terms.",
  ),
});

export async function POST(req: NextRequest) {
  try {
    const { data, error } = await parseBody(req, signUpSchema, { nameField: false });
    if (error) return error;
    const { name, email, password } = data;

    const limited = await rateLimit("SIGN_UP", clientIp(req));
    if (limited) return limited;

    const normalizedEmail = normalizeEmail(email);

    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const hashed = await bcrypt.hash(password, 12);
    await prisma.user.create({
      data: {
        email: normalizedEmail,
        name: name || null,
        password: hashed,
      },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[sign-up]", err);
    reportError(err, "sign-up");
    return NextResponse.json(
      { error: "Something went wrong." },
      { status: 500 }
    );
  }
}
