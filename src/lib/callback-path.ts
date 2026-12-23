import { ROUTES } from "@/constants";

/**
 * Where to go after signing in: the page the visitor was sent here from, or the
 * workout screen. `callbackUrl` is part of the address, so anyone can write a
 * link with it; only a page of this site is accepted.
 */
export function callbackPath(callbackUrl: string | null): string {
  if (!callbackUrl?.startsWith("/")) return ROUTES.HOME;
  const site = "http://localhost";
  let url: URL;
  try {
    // Parsed as the browser would, since "/\\evil.com" also leads to another site.
    url = new URL(callbackUrl, site);
  } catch {
    return ROUTES.HOME;
  }
  const path = url.pathname + url.search + url.hash;
  // "/.//evil.com" comes out as "//evil.com".
  if (url.origin !== site || path.startsWith("//") || path.startsWith("/api/")) return ROUTES.HOME;
  return path;
}
