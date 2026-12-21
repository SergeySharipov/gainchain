"use client";

import { useEffect } from "react";
import { Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";

const UNDO_WINDOW_MS = 6000;

export function UndoToast({
  message,
  onUndo,
  onDismiss,
  className,
}: {
  message: string;
  onUndo: () => void;
  onDismiss: () => void;
  /** Overrides the default position, which clears the workout screen's floating buttons. */
  className?: string;
}) {
  useEffect(() => {
    const id = setTimeout(onDismiss, UNDO_WINDOW_MS);
    return () => clearTimeout(id);
  }, [onDismiss]);

  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-x-3 bottom-[calc(8.25rem+env(safe-area-inset-bottom))] z-50",
        className,
      )}
    >
      <div
        role="status"
        className="pointer-events-auto mx-auto flex max-w-[480px] items-center justify-between gap-3 rounded-full border border-white/20 bg-secondary py-1.5 pl-4 pr-1.5 shadow-lg"
      >
        <span className="text-sm">{message}</span>
        <button
          type="button"
          onClick={onUndo}
          className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-primary hover:bg-white/10"
        >
          <Undo2 className="h-4 w-4" />
          Undo
        </button>
      </div>
    </div>
  );
}
