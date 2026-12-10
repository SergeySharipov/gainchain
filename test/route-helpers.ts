import { NextRequest, NextResponse } from "next/server";
import { LOCAL_DATE_HEADER } from "@/lib/date";

export const TEST_USER_ID = "user-1";

export const signedIn = () => ({ error: null, userId: TEST_USER_ID });

export const signedOut = () => ({
  error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
  userId: null,
});

/** A date-only value as the DB returns it: UTC midnight. */
export const day = (dateOnly: string) => new Date(`${dateOnly}T00:00:00.000Z`);

/** Next 16 passes dynamic route params as a promise. */
export const params = <T extends Record<string, string>>(value: T) => ({
  params: Promise.resolve(value),
});

export const jsonRequest = (body: unknown, method = "POST", url = "http://localhost/api/test") =>
  new NextRequest(url, {
    method,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

export const getRequest = (url = "http://localhost/api/test") => new NextRequest(url);

/** `req` as sent by a browser whose local date is `today` (see apiFetch). */
export const fromLocalDate = <R extends Request>(req: R, today: string): R => {
  req.headers.set(LOCAL_DATE_HEADER, today);
  return req;
};
