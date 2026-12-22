"use client";

import { useIsRestoring } from "@tanstack/react-query";
import { Spinner } from "@/components/ui/spinner";
import { useHydrated } from "@/hooks/use-hydrated";

/**
 * Signed-in pages draw from the query cache persisted in IndexedDB and from
 * the browser's date, neither of which the server has. So the server and the
 * hydrating client both draw this placeholder, and pages mount only in the
 * browser, after the cache is restored: no hydration mismatch, and no flash
 * of an empty page while the cache loads.
 *
 * The placeholder has no skeleton on purpose. Every page draws its own once
 * mounted, and a shared one here would show one page's shape on all of them,
 * then jump to the page's own. It stays blank at first, and a spinner fades in
 * only when the wait is long enough to notice.
 */
export function HydrationGate({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const restoring = useIsRestoring();

  if (!hydrated || restoring) {
    return (
      <div aria-busy="true" className="flex min-h-[70vh] items-center justify-center">
        <Spinner className="delayed-spinner size-8 text-primary" />
      </div>
    );
  }
  return <>{children}</>;
}
