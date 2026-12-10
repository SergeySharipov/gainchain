import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

// Auth.js session, CSRF and callback cookies, in every naming it has used.
const AUTH_COOKIE_PREFIXES = [
  "authjs.",
  "__Secure-authjs.",
  "__Host-authjs.",
  "next-auth.",
  "__Secure-next-auth.",
  "__Host-next-auth.",
];

/**
 * Expire every Auth.js cookie the request carried, on `response`. Used when a
 * session is refused, so the browser drops it at once and the next page load
 * is signed out (the proxy only checks that a session cookie exists).
 */
export async function clearAuthCookies(response: NextResponse): Promise<NextResponse> {
  const jar = await cookies();
  for (const { name } of jar.getAll()) {
    if (!AUTH_COOKIE_PREFIXES.some((prefix) => name.startsWith(prefix))) continue;
    response.cookies.set({
      name,
      value: "",
      expires: new Date(0),
      path: "/",
      // Browsers ignore a Set-Cookie for a __Secure- or __Host- cookie that
      // lacks Secure, which would leave the production session cookie in place.
      secure: name.startsWith("__Secure-") || name.startsWith("__Host-"),
    });
  }
  return response;
}
