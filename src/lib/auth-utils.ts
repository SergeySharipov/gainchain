import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { clearAuthCookies } from "@/lib/auth-cookies";
import { NextResponse } from "next/server";

export async function getCurrentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

/**
 * A 401 that also expires the request's session cookie, so the browser is
 * signed out by the time it sees the error and can go straight to sign-in.
 */
async function unauthorized(error: string) {
  return {
    error: await clearAuthCookies(NextResponse.json({ error }, { status: 401 })),
    userId: null,
  };
}

export async function requireAuth() {
  const session = await auth();
  const userId = session?.user?.id ?? null;
  // No session, or a cookie that can't be read (expired, or signed with
  // another secret): either way the cookie is no use, so drop it.
  if (!userId) return unauthorized("Unauthorized");

  // Ensure user actually exists in the DB (prevents foreign key errors after DB resets)
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordChangedAt: true },
  });

  if (!user) {
    console.warn(`Authenticated userId ${userId} not found in database.`);
    return unauthorized("Unauthorized (Session Stale)");
  }

  // A password reset signs out every login made before it. A login with no
  // sign-in time predates recording it, so it is older than any reset too.
  const signedInAt = session?.signedInAt;
  if (
    user.passwordChangedAt &&
    (signedInAt === undefined || signedInAt < user.passwordChangedAt.getTime())
  ) {
    return unauthorized("Unauthorized (Session Stale)");
  }

  return { error: null, userId };
}
