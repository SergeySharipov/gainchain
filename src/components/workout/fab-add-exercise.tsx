"use client";

import { useState } from "react";
import { Plus, List, CalendarDays, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function FabAddExercise({
  onFromList,
  onFromDay,
  onGenerate,
  onAutoPlan,
}: {
  onFromList: () => void;
  onFromDay: () => void;
  onGenerate: () => void;
  onAutoPlan: () => void;
}) {
  const [open, setOpen] = useState(false);

  const choices = [
    { label: "From list", Icon: List, onPick: onFromList },
    { label: "From a day", Icon: CalendarDays, onPick: onFromDay },
    { label: "Plan today's workout", Icon: Sparkles, onPick: onAutoPlan, highlighted: true },
    { label: "Enter an AI prompt", Icon: Sparkles, onPick: onGenerate },
  ];

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm"
          aria-hidden="true"
          onClick={() => setOpen(false)}
        />
      )}

      <div className="pointer-events-none fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40">
        {/* Only the buttons take taps: this row spans the page and lies over the rest timer. */}
        <div className="mx-auto flex max-w-[480px] flex-col items-end gap-3 *:pointer-events-auto">
          {open &&
            choices.map(({ label, Icon, onPick, highlighted }) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onPick();
                }}
                className="group flex items-center gap-2 rounded-full active:scale-95 transition-transform"
              >
                <span className="text-sm font-semibold border border-white/20 bg-secondary text-foreground px-3.5 py-1.5 rounded-full shadow-lg whitespace-nowrap transition-colors group-hover:brightness-125">
                  {label}
                </span>
                <span
                  className={cn(
                    "w-12 h-12 rounded-full border border-white/20 bg-secondary shadow-lg flex items-center justify-center transition-colors group-hover:brightness-125",
                    highlighted ? "text-primary" : "text-foreground",
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
              </button>
            ))}

          <button
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close add menu" : "Add exercise"}
            aria-expanded={open}
            className={cn(
              "w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:bg-primary/90 transition-all active:scale-95",
              open && "rotate-45",
            )}
            style={{ transition: "transform 0.2s, background-color 0.15s" }}
          >
            <Plus className="h-5 w-5" strokeWidth={3} />
          </button>
        </div>
      </div>
    </>
  );
}
