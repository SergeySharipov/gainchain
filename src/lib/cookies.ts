/**
 * Lightweight client-side cookie helpers.
 * All functions are no-ops during SSR (typeof document === "undefined").
 */

export interface CookieOptions {
  /** Lifetime in seconds. Defaults to 1 day. */
  maxAge?: number;
  path?: string;
  sameSite?: "Strict" | "Lax" | "None";
  secure?: boolean;
}

const DEFAULT_OPTIONS: Required<CookieOptions> = {
  maxAge: 60 * 60 * 24, // 1 day
  path: "/",
  sameSite: "Lax",
  secure: false,
};

export function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${encodeURIComponent(name)}=([^;]*)`)
  );
  return match ? decodeURIComponent(match[1]) : null;
}

export function setCookie(
  name: string,
  value: string,
  options: CookieOptions = {}
): void {
  if (typeof document === "undefined") return;
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const parts = [
    `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
    `max-age=${opts.maxAge}`,
    `path=${opts.path}`,
    `SameSite=${opts.sameSite}`,
  ];
  if (opts.secure) parts.push("Secure");
  document.cookie = parts.join("; ");
}

export function deleteCookie(name: string, path = "/"): void {
  if (typeof document === "undefined") return;
  document.cookie = `${encodeURIComponent(name)}=; max-age=0; path=${path}`;
}
