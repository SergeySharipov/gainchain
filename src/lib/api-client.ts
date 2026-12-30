import { LOCAL_DATE_HEADER, localDateString } from "@/lib/date";
import { ROUTES } from "@/constants";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public data?: Record<string, unknown>
  ) {
    super(message);
  }
}

async function apiRequest(url: string, options?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      // The server works out "today" from this, not from its own clock.
      [LOCAL_DATE_HEADER]: localDateString(),
      ...options?.headers,
    },
  });

  if (!res.ok) {
    let message = res.statusText;
    let data: Record<string, unknown> | undefined;
    try {
      const body = await res.json();
      message = body?.error ?? message;
      data = body;
    } catch {
      // Response wasn't JSON — use statusText
    }
    // The 401 already expired the session cookie (see requireAuth), so the
    // user is signed out: show the sign-in page. The page is navigating away,
    // so the caller's promise never settles. As the proxy does, it says which
    // page to come back to.
    if (res.status === 401 && typeof window !== "undefined") {
      const { pathname, search } = window.location;
      window.location.href = `${ROUTES.SIGN_IN}?callbackUrl=${encodeURIComponent(pathname + search)}`;
      return new Promise(() => {});
    }

    throw new ApiError(res.status, message, data);
  }

  return res;
}

export async function apiFetch<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const res = await apiRequest(url, options);

  // A 204 has no body to parse (e.g. deleting a goal).
  if (res.status === 204) return undefined as T;

  return res.json();
}

/** Like apiFetch, for a route that answers with a file. */
export async function apiFetchBlob(url: string): Promise<Blob> {
  return (await apiRequest(url)).blob();
}

/**
 * What to tell the user when a request fails. A 409 is the server explaining
 * why the change can't be made (say, a date that's already taken), so its
 * words beat the caller's generic `fallback`.
 */
export function errorToastMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError && error.status === 409 ? error.message : fallback;
}
