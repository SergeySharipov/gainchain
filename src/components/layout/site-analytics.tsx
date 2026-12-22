"use client";

import { Analytics } from "@vercel/analytics/next";
import { stripQuery } from "@/lib/strip-query";

/** Page visits, sent without the query string: the password reset link has its token there. */
export function SiteAnalytics() {
  return <Analytics beforeSend={(event) => ({ ...event, url: stripQuery(event.url) })} />;
}
