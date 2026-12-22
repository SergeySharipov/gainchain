import * as Sentry from "@sentry/nextjs";
import { after } from "next/server";

/**
 * Report an error the server caught and answered itself, which Next.js
 * therefore never sees. `area` is the tag to find it by in Sentry.
 */
export function reportError(error: unknown, area: string): void {
  Sentry.captureException(error, { tags: { area } });
  try {
    // The function may be frozen once it has answered; hold it until the report is out.
    after(() => Sentry.flush(2000));
  } catch {
    // Not inside a request (tests, scripts): nothing to hold open.
  }
}
