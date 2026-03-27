"use client";

import { Plus } from "lucide-react";

export function FabAddExercise({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="fixed bottom-20 right-4 z-40 w-14 h-14 rounded-full bg-cyan text-navy shadow-lg shadow-cyan/20 flex items-center justify-center hover:bg-cyan/90 transition-colors active:scale-95"
      style={{ maxWidth: "480px" }}
    >
      <Plus className="h-6 w-6" strokeWidth={3} />
    </button>
  );
}
