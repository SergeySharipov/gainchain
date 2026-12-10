"use client";

import { useEffect } from "react";
import { clearPersistedQueryCache } from "@/lib/query-persister";

/**
 * The proxy only lets signed-out users see the auth pages, so reaching one
 * means whoever signs in next may not be the user the saved cache belongs to.
 * Sign-out clears it too; this also covers an expired session.
 */
export function ClearQueryCache() {
  useEffect(() => {
    void clearPersistedQueryCache();
  }, []);
  return null;
}
