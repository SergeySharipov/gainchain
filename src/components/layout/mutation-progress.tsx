"use client";

import { useIsMutating } from "@tanstack/react-query";

/**
 * A thin bar along the top of the screen while any change is being saved.
 * It fades in after a short CSS delay, so quick saves don't flash it.
 */
export function MutationProgress() {
  const isMutating = useIsMutating() > 0;
  if (!isMutating) return null;

  return (
    <div
      role="progressbar"
      aria-label="Saving"
      className="mutation-progress pointer-events-none fixed inset-x-0 top-0 z-[70] h-0.5 overflow-hidden bg-primary/15"
    >
      <div className="mutation-progress-bar h-full w-1/3 bg-primary" />
    </div>
  );
}
