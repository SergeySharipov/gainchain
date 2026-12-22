import type { Breadcrumb, ErrorEvent, EventHint, ExhaustiveDataCollection } from "@sentry/nextjs";

/** Unset (local development, CI) means nothing is ever sent. */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

/** Page changes and requests. Clicks and console output can hold what the user typed or logged. */
const BREADCRUMB_CATEGORIES = ["navigation", "fetch", "xhr", "http"];

/**
 * Takes personal data out of error text: emails, what follows the ? or # in a
 * URL (the password reset link has its token there), the values Prisma prints
 * when it rejects a query, and the text a failed JSON parse quotes.
 */
export function scrubText(text: string): string {
  const prisma = /^\s*Invalid [\s\S]*? invocation/.exec(text);
  if (prisma) {
    const reason = text.slice(prisma[0].length).replace(/^:/, "").trim().split("\n").at(-1)!.trim();
    text = reason ? `${prisma[0].trim()}: ${reason}` : prisma[0].trim();
  }
  return text
    .replace(/^(Unexpected .*?), [\s\S]*( is not valid JSON)$/, "$1, […]$2")
    .replace(/((?:https?:\/\/|\/)[^\s"'?#]*)[?#][^\s"']*/g, "$1")
    .replace(/[^\s@"'<>(=:]+@[^\s@"'<>),]+\.[^\s@"'<>),]+/g, "[email]");
}

export function scrubEvent(event: ErrorEvent, hint?: EventHint): ErrorEvent {
  // Prisma leaves the message empty when it can't connect; the code says why.
  const code = (hint?.originalException as { code?: unknown } | null | undefined)?.code;
  if (typeof code === "string") event.tags = { ...event.tags, code };
  if (event.message) event.message = scrubText(event.message);
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = scrubText(exception.value);
  }
  if (event.request?.url) event.request.url = scrubText(event.request.url);
  return event;
}

export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  if (!BREADCRUMB_CATEGORIES.includes(breadcrumb.category ?? "")) return null;
  for (const [key, value] of Object.entries(breadcrumb.data ?? {})) {
    if (typeof value === "string") breadcrumb.data![key] = scrubText(value);
  }
  return breadcrumb;
}

/**
 * Shared by the browser and the server. Errors only: no tracing, replays, logs
 * or visit counts. The app holds health data, so everything the SDK would
 * collect about a request or its user is off. `satisfies` breaks the build if
 * an update adds a kind of data, so that it gets a decision too.
 */
export const sentryOptions = {
  dsn,
  enabled: !!dsn,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: { allow: ["user-agent"] }, response: false },
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
    frameContextLines: 5,
  } satisfies ExhaustiveDataCollection,
  beforeSend: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
};
