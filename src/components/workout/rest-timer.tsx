"use client";

import { Minus, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function RestTimer({
  remaining,
  total,
  finished,
  onAdjust,
  onStop,
}: {
  remaining: number;
  total: number;
  finished: boolean;
  onAdjust: (deltaSec: number) => void;
  onStop: () => void;
}) {
  const pct = Math.min(100, Math.max(0, (remaining / Math.max(total, 1)) * 100));
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-40">
      <div className="mx-auto max-w-[480px]">
        <div
          role="timer"
          aria-live="off"
          className={cn(
            "pointer-events-auto relative flex h-12 items-center gap-1 overflow-hidden rounded-full glass border pl-2 pr-1 shadow-lg",
            finished ? "border-green-400/60" : "border-glass-border",
            // Align left, leaving room for the add FAB on the right.
            "w-[calc(100%-4rem)]",
          )}
        >
          <button
            type="button"
            onClick={() => onAdjust(-15)}
            aria-label="Subtract 15 seconds"
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-white/[0.06]"
          >
            <Minus className="h-4 w-4" />
          </button>
          <div className="flex flex-1 flex-col items-center leading-none">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
              {finished ? "Go!" : "Rest"}
            </span>
            <span
              className={cn(
                "font-mono text-lg font-bold tabular-nums",
                finished ? "text-green-400" : "text-cyan",
              )}
            >
              {fmt(remaining)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onAdjust(15)}
            aria-label="Add 15 seconds"
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-white/[0.06]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onStop}
            aria-label="Skip rest"
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-white/[0.06]"
          >
            <X className="h-4 w-4" />
          </button>
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-0.5 bg-white/[0.06]"
          >
            <div
              className="h-full bg-cyan transition-[width] duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
