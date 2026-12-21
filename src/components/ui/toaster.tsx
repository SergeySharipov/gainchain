"use client";

import { useSyncExternalStore } from "react";
import { AlertCircle, Check, X } from "lucide-react";
import {
  dismissToast,
  getServerToasts,
  getToasts,
  subscribeToasts,
} from "@/lib/toast";

export function Toaster() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts, getServerToasts);
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-[60] flex flex-col items-center gap-2">
      {toasts.map((toast) =>
        toast.kind === "success" ? (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex items-center gap-2 rounded-full border border-primary/50 bg-secondary py-2 pl-3 pr-4 text-sm font-medium text-primary shadow-lg"
          >
            <Check className="h-4 w-4 shrink-0" />
            <span>{toast.message}</span>
          </div>
        ) : (
          <div
            key={toast.id}
            role="alert"
            className="pointer-events-auto flex w-full max-w-[480px] items-center gap-2 rounded-xl border border-destructive/70 bg-[#2a0f14] py-2 pl-3 pr-1.5 text-sm text-destructive shadow-lg"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss"
              className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-destructive/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ),
      )}
    </div>
  );
}
