"use client";

import { useSyncExternalStore } from "react";
import { AlertCircle, Sparkles, X } from "lucide-react";
import {
  dismissToast,
  getServerToasts,
  getToasts,
  subscribeToasts,
} from "@/lib/toast";
import { cn } from "@/lib/utils";

export function Toaster() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts, getServerToasts);
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-[60] flex flex-col items-center gap-2">
      {toasts.map((toast) => {
        const error = toast.kind === "error";
        const Icon = error ? AlertCircle : Sparkles;
        return (
          <div
            key={toast.id}
            role={error ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex w-full max-w-[480px] items-center gap-2 rounded-xl border py-2 pl-3 pr-1.5 text-sm shadow-lg backdrop-blur",
              error
                ? "border-red-400/30 bg-[#2a0f14]/95 text-red-300"
                : "border-cyan/30 bg-navy-card/95 text-cyan",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss"
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full",
                error ? "hover:bg-red-400/15" : "hover:bg-cyan/15",
              )}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
