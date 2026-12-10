"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False on the server and during hydration, true after. A page whose first
 * paint depends on the persisted query cache or the browser's clock (today's
 * date) renders its skeleton until then, so server and client HTML match.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
