import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIES, ROUTES } from "@/constants";

const AUTH_PAGES = [
  ROUTES.SIGN_IN,
  ROUTES.SIGN_UP,
  ROUTES.FORGOT_PASSWORD,
  ROUTES.RESET_PASSWORD,
];

/** Readable by anyone, signed in or not. */
const PUBLIC_PAGES: string[] = [ROUTES.TERMS, ROUTES.PRIVACY];

export function proxy(req: NextRequest) {
  const sessionToken =
    req.cookies.get(AUTH_COOKIES.SESSION_TOKEN)?.value ||
    req.cookies.get(AUTH_COOKIES.SECURE_SESSION_TOKEN)?.value;

  const isLoggedIn = !!sessionToken;
  const { pathname } = req.nextUrl;
  const isAuthPage = AUTH_PAGES.some((p) => pathname.startsWith(p));
  const isApi = pathname.startsWith("/api");

  if (isApi || PUBLIC_PAGES.includes(pathname)) return NextResponse.next();

  if (isAuthPage) {
    if (isLoggedIn) {
      return NextResponse.redirect(new URL(ROUTES.HOME, req.url));
    }
    return NextResponse.next();
  }

  // The landing page is for visitors; signed-in users go straight to their workout.
  if (pathname === "/") {
    return isLoggedIn
      ? NextResponse.redirect(new URL(ROUTES.HOME, req.url))
      : NextResponse.next();
  }

  if (!isLoggedIn) {
    const signInUrl = new URL(ROUTES.SIGN_IN, req.url);
    signInUrl.searchParams.set("callbackUrl", pathname + req.nextUrl.search);
    return NextResponse.redirect(signInUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next|favicon|apple-touch-icon|opengraph-image|site\\.webmanifest|sw\\.js|web-app-manifest|icons).*)"],
};
