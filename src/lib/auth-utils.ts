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
  let user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, image: true },
  });

  if (!user) {
    // Try to recreate the user from session data if available
    const session = await auth();
    if (session?.user?.email) {
      console.log(`Recreating user ${session.user.email} from session data...`);
      try {
        user = await prisma.user.create({
          data: {
            id: userId,
            email: session.user.email,
            name: session.user.name || undefined,
            image: session.user.image || undefined,
          },
        });
        console.log(`Successfully recreated user: ${userId}`);
      } catch (error) {
        console.error(`Failed to recreate user ${userId}:`, error);
        return {
          error: NextResponse.json(
            { error: "Unauthorized (Session Stale)" },
            { status: 401 },
          ),
          userId: null,
        };
      }
    } else {
      console.warn(
        `Authenticated userId ${userId} not found in database. Stale session?`,
      );
      return {
        error: NextResponse.json(
          { error: "Unauthorized (Session Stale)" },
          { status: 401 },
        ),
        userId: null,
      };
    }
  }

  return { error: null, userId };
}
