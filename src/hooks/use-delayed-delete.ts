"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Storage can be blocked by the browser; the delete then only relies on the
// request sent as the page closes.
function savePending(key: string, id: string | null) {
  try {
    if (id) sessionStorage.setItem(key, id);
    else sessionStorage.removeItem(key);
  } catch {}
}

function loadPending(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Deletes that can be undone: an item is hidden at once, but `remove` only
 * reaches the server once the undo offer is over. One delete waits at a time;
 * starting another commits the one before it.
 *
 * Reloading or closing the page ends the offer too. `remove` is then called as
 * the page goes away, so its request must outlive the page (`keepalive`), and
 * called again after a reload: the saved query cache still holds the item. It
 * must therefore accept an item that is already gone.
 */
export function useDelayedDelete(
  remove: (id: string, options: { onError: () => void }) => void,
  /** Where the waiting delete is kept across a reload. */
  storageKey: string,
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
    savePending(storageKey, null);
    setPendingId(null);
    remove(id, { onError: () => unhide(id) });
  }, [remove, unhide, storageKey]);

  // Leaving the page (or the tab unmounting) must not turn "delete" into "keep".
  useEffect(() => commit, [commit]);

  useEffect(() => {
    const interrupted = loadPending(storageKey);
    if (interrupted && interrupted !== pendingRef.current) {
      savePending(storageKey, null);
      remove(interrupted, { onError: () => {} });
    }

    // Not `commit`: the saved id has to survive for the reloaded page.
    const onPageHide = () => {
      if (pendingRef.current) remove(pendingRef.current, { onError: () => {} });
    };
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, [remove, storageKey]);

  function start(id: string) {
    commit();
    pendingRef.current = id;
    savePending(storageKey, id);
    setPendingId(id);
    setHiddenIds((prev) => new Set(prev).add(id));
  }

  function undo() {
    const id = pendingRef.current;
    pendingRef.current = null;
    savePending(storageKey, null);
    setPendingId(null);
    if (id) unhide(id);
  }

  return { hiddenIds, pendingId, start, undo, commit };
}
