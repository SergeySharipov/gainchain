import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "@/lib/sentry-options";

if (sentryOptions.enabled) {
  Sentry.init({
    ...sentryOptions,
    // Counts visits, which Vercel Analytics already does.
    integrations: (defaults) => defaults.filter(({ name }) => name !== "BrowserSession"),
  });
}
