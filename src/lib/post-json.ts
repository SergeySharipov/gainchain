export const NO_CONNECTION = "Couldn't connect. Check your connection and try again.";

/**
 * Post a signed-out form. Resolves with what to tell the user when it failed,
 * or null when it worked. Never rejects, so a dropped connection can't leave
 * the form's button loading forever.
 */
export async function postJson(url: string, body: unknown): Promise<string | null> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return NO_CONNECTION;
  }
  if (res.ok) return null;
  // An error page from the host isn't JSON.
  const data = await res.json().catch(() => null);
  return data?.error ?? "Something went wrong.";
}
