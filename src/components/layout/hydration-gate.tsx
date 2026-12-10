"use client";

import { useIsRestoring } from "@tanstack/react-query";
import { useHydrated } from "@/hooks/use-hydrated";

/**
 * Signed-in pages draw from the query cache persisted in IndexedDB and from
 * the browser's date, neither of which the server has. So the server and the
 * hydrating client both draw this placeholder, and pages mount only in the
 * browser, after the cache is restored: no hydration mismatch, and no flash
 * of an empty page while the cache loads.
 *
 * The placeholder is blank on purpose. Every page draws its own loading
 * skeleton once mounted, and a shared one here would show one page's shape
 * on all of them, then jump to the page's own.
 */
export function HydrationGate({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const restoring = useIsRestoring();

  if (!hydrated || restoring) {
    return (
      <div role="status" aria-busy="true">
        <span className="sr-only">Loading</span>
      </div>
    );
  }
  return <>{children}</>;
}
