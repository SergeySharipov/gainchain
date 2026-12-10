import { LOCAL_DATE_HEADER, localDateString } from "@/lib/date";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public data?: Record<string, unknown>
  ) {
    super(message);
  }
}

export async function apiFetch<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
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
    // On 401, force server-side cookie cleanup (one-shot to prevent loops)
    if (
      res.status === 401 &&
      typeof window !== "undefined" &&
      !sessionStorage.getItem("auth_logout")
    ) {
      sessionStorage.setItem("auth_logout", "1");
      window.location.href = "/api/force-logout";
      return new Promise(() => {});
    }

    throw new ApiError(res.status, message, data);
  }

  // A 204 has no body to parse (e.g. deleting a goal).
  if (res.status === 204) return undefined as T;

  return res.json();
}
