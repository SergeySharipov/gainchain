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

  const handleFromList = () => {
    setOpen(false);
    onFromList();
  };

  const handleFromDay = () => {
    setOpen(false);
    onFromDay();
  };

  const handleGenerate = () => {
    setOpen(false);
    onGenerate();
  };

  const handleAutoPlan = () => {
    setOpen(false);
    onAutoPlan();
  };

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
          {open && (
            <>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold border border-white/20 bg-secondary text-foreground px-3.5 py-1.5 rounded-full shadow-lg whitespace-nowrap">
                  From list
                </span>
                <button
                  onClick={handleFromList}
                  aria-label="Add from exercise list"
                  className="w-12 h-12 rounded-full border border-white/20 bg-secondary text-foreground shadow-lg flex items-center justify-center hover:brightness-125 transition-colors active:scale-95"
                >
                  <List className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold border border-white/20 bg-secondary text-foreground px-3.5 py-1.5 rounded-full shadow-lg whitespace-nowrap">
                  From a day
                </span>
                <button
                  onClick={handleFromDay}
                  aria-label="Add from a previous day"
                  className="w-12 h-12 rounded-full border border-white/20 bg-secondary text-foreground shadow-lg flex items-center justify-center hover:brightness-125 transition-colors active:scale-95"
                >
                  <CalendarDays className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold border border-white/20 bg-secondary text-foreground px-3.5 py-1.5 rounded-full shadow-lg whitespace-nowrap">
                  Plan today&apos;s workout
                </span>
                <button
                  onClick={handleAutoPlan}
                  aria-label="Plan today's workout"
                  className="w-12 h-12 rounded-full border border-white/20 bg-secondary text-primary shadow-lg flex items-center justify-center hover:brightness-125 transition-colors active:scale-95"
                >
                  <Sparkles className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold border border-white/20 bg-secondary text-foreground px-3.5 py-1.5 rounded-full shadow-lg whitespace-nowrap">
                  Enter an AI prompt
                </span>
                <button
                  onClick={handleGenerate}
                  aria-label="Enter an AI prompt"
                  className="w-12 h-12 rounded-full border border-white/20 bg-secondary text-foreground shadow-lg flex items-center justify-center hover:brightness-125 transition-colors active:scale-95"
                >
                  <Sparkles className="h-5 w-5" />
                </button>
              </div>
            </>
          )}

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
