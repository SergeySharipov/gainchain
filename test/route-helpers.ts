import { NextResponse } from "next/server";

export const TEST_USER_ID = "user-1";

export const signedIn = () => ({ error: null, userId: TEST_USER_ID });

export const signedOut = () => ({
  error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
  userId: null,
});

/** A date-only value as the DB returns it: UTC midnight. */
export const day = (dateOnly: string) => new Date(`${dateOnly}T00:00:00.000Z`);
