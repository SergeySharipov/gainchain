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
    headers: { "Content-Type": "application/json", ...options?.headers },
    ...options,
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
    // Auto-logout on auth errors so the user isn't stuck
    if (res.status === 401 && !window.location.pathname.startsWith("/sign-in")) {
      document.cookie.split(";").forEach((c) => {
        const name = c.split("=")[0].trim();
        if (name.startsWith("authjs.") || name.startsWith("__Secure-authjs.")) {
          document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
        }
      });
      window.location.href = "/sign-in";
    }

    throw new ApiError(res.status, message, data);
  }

  return res.json();
}
