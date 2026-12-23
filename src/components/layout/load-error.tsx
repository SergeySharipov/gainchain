"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * True when a query has nothing to show and isn't about to: it failed, or the
 * device is offline. An empty screen here would read as lost data.
 */
export function loadFailed(query: Pick<UseQueryResult, "data" | "isError" | "isPaused">): boolean {
  return query.data === undefined && (query.isError || query.isPaused);
}

/** Shown in place of data that couldn't be loaded. */
export function LoadError({
  title,
  description = "Your data is safe. Check your connection and try again.",
  onRetry,
  className,
}: {
  title: string;
  description?: string;
  onRetry: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn("flex flex-col items-center justify-center px-6 py-24 text-center", className)}
    >
      <h2 className="text-lg font-semibold mb-1">{title}</h2>
      <p className="text-sm text-muted-foreground mb-6">{description}</p>
      <Button
        onClick={onRetry}
        className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
      >
        Retry
      </Button>
    </div>
  );
}
