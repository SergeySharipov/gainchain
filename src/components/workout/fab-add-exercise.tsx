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
        <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
      )}

      <div className="fixed bottom-24 right-4 z-40 flex flex-col items-end gap-3">
        {open && (
          <>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold bg-navy-light text-foreground px-3 py-1.5 rounded-full shadow-lg border border-glass-border whitespace-nowrap">
                From list
              </span>
              <button
                onClick={handleFromList}
                className="w-11 h-11 rounded-full bg-navy-light border border-glass-border text-foreground shadow-lg flex items-center justify-center hover:bg-white/10 transition-colors active:scale-95"
              >
                <List className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold bg-navy-light text-foreground px-3 py-1.5 rounded-full shadow-lg border border-glass-border whitespace-nowrap">
                From a day
              </span>
              <button
                onClick={handleFromDay}
                className="w-11 h-11 rounded-full bg-navy-light border border-glass-border text-foreground shadow-lg flex items-center justify-center hover:bg-white/10 transition-colors active:scale-95"
              >
                <CalendarDays className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold bg-navy-light text-foreground px-3 py-1.5 rounded-full shadow-lg border border-glass-border whitespace-nowrap">
                Plan today&apos;s workout
              </span>
              <button
                onClick={handleAutoPlan}
                className="w-11 h-11 rounded-full bg-cyan/20 border border-cyan/40 text-cyan shadow-lg flex items-center justify-center hover:bg-cyan/30 transition-colors active:scale-95"
              >
                <Sparkles className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold bg-navy-light text-foreground px-3 py-1.5 rounded-full shadow-lg border border-glass-border whitespace-nowrap">
                Enter an AI prompt
              </span>
              <button
                onClick={handleGenerate}
                className="w-11 h-11 rounded-full bg-navy-light border border-glass-border text-foreground shadow-lg flex items-center justify-center hover:bg-white/10 transition-colors active:scale-95"
              >
                <Sparkles className="h-5 w-5" />
              </button>
            </div>
          </>
        )}

        <button
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "w-14 h-14 rounded-full bg-cyan text-navy shadow-lg shadow-cyan/20 flex items-center justify-center hover:bg-cyan/90 transition-all active:scale-95",
            open && "rotate-45",
          )}
          style={{ transition: "transform 0.2s, background-color 0.15s" }}
        >
          <Plus className="h-6 w-6" strokeWidth={3} />
        </button>
      </div>
    </>
  );
}
