"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Deletes that can be undone: an item is hidden at once, but `remove` only
 * reaches the server once the undo offer is over. One delete waits at a time;
 * starting another commits the one before it.
 */
export function useDelayedDelete(
  remove: (id: string, options: { onError: () => void }) => void,
) {
  // Stays hidden after the commit too, until the list is refetched without it.
  const [hiddenIds, setHiddenIds] = useState<ReadonlySet<string>>(new Set());
  const [pendingId, setPendingId] = useState<string | null>(null);
  const pendingRef = useRef<string | null>(null);

  const unhide = useCallback((id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const commit = useCallback(() => {
    const id = pendingRef.current;
    if (!id) return;
    pendingRef.current = null;
    setPendingId(null);
    remove(id, { onError: () => unhide(id) });
  }, [remove, unhide]);

  // Leaving the page (or the tab unmounting) must not turn "delete" into "keep".
  useEffect(() => commit, [commit]);

  function start(id: string) {
    commit();
    pendingRef.current = id;
    setPendingId(id);
    setHiddenIds((prev) => new Set(prev).add(id));
  }

  function undo() {
    const id = pendingRef.current;
    pendingRef.current = null;
    setPendingId(null);
    if (id) unhide(id);
  }

  return { hiddenIds, pendingId, start, undo, commit };
}
