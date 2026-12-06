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
          className="fixed inset-0 z-30"
          aria-hidden="true"
          onClick={() => setOpen(false)}
        />
      )}

      <div className="pointer-events-none fixed inset-x-3 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-40">
        <div className="pointer-events-auto mx-auto flex max-w-[480px] flex-col items-end gap-3">
          {open && (
            <>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold glass text-foreground px-3 py-1.5 rounded-full shadow-lg border border-glass-border whitespace-nowrap">
                  From list
                </span>
                <button
                  onClick={handleFromList}
                  aria-label="Add from exercise list"
                  className="w-11 h-11 rounded-full glass border border-glass-border text-foreground shadow-lg flex items-center justify-center hover:brightness-125 transition-colors active:scale-95"
                >
                  <List className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold glass text-foreground px-3 py-1.5 rounded-full shadow-lg border border-glass-border whitespace-nowrap">
                  From a day
                </span>
                <button
                  onClick={handleFromDay}
                  aria-label="Add from a previous day"
                  className="w-11 h-11 rounded-full glass border border-glass-border text-foreground shadow-lg flex items-center justify-center hover:brightness-125 transition-colors active:scale-95"
                >
                  <CalendarDays className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold glass text-foreground px-3 py-1.5 rounded-full shadow-lg border border-glass-border whitespace-nowrap">
                  Plan today&apos;s workout
                </span>
                <button
                  onClick={handleAutoPlan}
                  aria-label="Plan today's workout"
                  className="w-11 h-11 rounded-full bg-cyan/20 border border-cyan/40 text-cyan shadow-lg flex items-center justify-center hover:bg-cyan/30 transition-colors active:scale-95"
                >
                  <Sparkles className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold glass text-foreground px-3 py-1.5 rounded-full shadow-lg border border-glass-border whitespace-nowrap">
                  Enter an AI prompt
                </span>
                <button
                  onClick={handleGenerate}
                  aria-label="Enter an AI prompt"
                  className="w-11 h-11 rounded-full glass border border-glass-border text-foreground shadow-lg flex items-center justify-center hover:brightness-125 transition-colors active:scale-95"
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
              "w-12 h-12 rounded-full bg-cyan text-navy shadow-lg shadow-cyan/20 flex items-center justify-center hover:bg-cyan/90 transition-all active:scale-95",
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
