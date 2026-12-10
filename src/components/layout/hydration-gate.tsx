"use client";

import { useIsRestoring } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { useHydrated } from "@/hooks/use-hydrated";

/**
 * Signed-in pages draw from the query cache persisted in IndexedDB and from
 * the browser's date, neither of which the server has. So the server and the
 * hydrating client both draw this skeleton, and pages mount only in the
 * browser, after the cache is restored: no hydration mismatch, and no flash
 * of an empty page while the cache loads.
 */
export function HydrationGate({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const restoring = useIsRestoring();

  if (!hydrated || restoring) {
    return (
      <div aria-busy="true" aria-label="Loading" className="space-y-4 p-4">
        <Skeleton className="h-12 w-full bg-white/[0.05]" />
        <Skeleton className="mx-auto h-8 w-48 bg-white/[0.05]" />
        <Skeleton className="h-32 w-full bg-white/[0.05]" />
        <Skeleton className="h-32 w-full bg-white/[0.05]" />
      </div>
    );
  }
  return <>{children}</>;
}
