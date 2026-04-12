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
    throw new ApiError(res.status, message, data);
  }

  return res.json();
}
