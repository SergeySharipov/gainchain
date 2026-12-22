"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** What a page shows when it crashes. Also reports the crash. */
export function ErrorScreen({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // A digest marks an error from the server, which has already reported it.
    if (error instanceof Error && "digest" in error && error.digest) return;
    Sentry.captureException(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-muted-foreground">
        This page hit a problem. Anything you already saved is safe.
      </p>
      <Button size="lg" className="mt-3 h-11 px-6" onClick={() => retry()}>
        Try again
      </Button>
    </main>
  );
}
