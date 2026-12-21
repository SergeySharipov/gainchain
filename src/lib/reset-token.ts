import crypto from "crypto";

/**
 * What the database keeps of a password reset token: only its hash, so someone
 * who can read the table can't use the links. The token is 32 random bytes, too
 * many to guess, so a plain fast hash is enough.
 */
export function hashResetToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
