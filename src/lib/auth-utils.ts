import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function getCurrentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function requireAuth() {
  const userId = await getCurrentUserId();
  if (!userId) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      userId: null,
    };
  }

  // Ensure user actually exists in the DB (prevents foreign key errors after DB resets)
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  if (!user) {
    console.warn(`Authenticated userId ${userId} not found in database.`);
    return {
      error: NextResponse.json(
        { error: "Unauthorized (Session Stale)" },
        { status: 401 }
      ),
      userId: null,
    };
  }

  return { error: null, userId };
}
