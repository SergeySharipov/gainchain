import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "@/lib/sentry-options";

export function register() {
  // The proxy runs on Node.js too, so there is no edge runtime to set up.
  if (process.env.NEXT_RUNTIME !== "nodejs" || !sentryOptions.enabled) return;
  Sentry.init({
    ...sentryOptions,
    // Without the defaults that count server starts and every request, failed or not.
    integrations: (defaults) => [
      ...defaults.filter(({ name }) => name !== "ProcessSession" && name !== "Http"),
      Sentry.httpIntegration({ sessions: false, disableIncomingRequestSpans: true }),
    ],
  });
}

export const onRequestError = Sentry.captureRequestError;
