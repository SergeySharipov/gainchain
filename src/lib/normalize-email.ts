/**
 * Emails are stored lowercased and trimmed (see sign-up), so every lookup by
 * a typed email must normalize the same way.
 */
export function normalizeEmail(email: string): string {
  return email.toLowerCase().trim();
}
