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
    // One-shot redirect on 401 — sessionStorage flag prevents loops
    if (
      res.status === 401 &&
      typeof window !== "undefined" &&
      !sessionStorage.getItem("auth_logout")
    ) {
      sessionStorage.setItem("auth_logout", "1");
      window.location.href = "/sign-in";
      // Halt further execution while navigating
      return new Promise(() => {});
    }

    throw new ApiError(res.status, message, data);
  }

  return res.json();
}
