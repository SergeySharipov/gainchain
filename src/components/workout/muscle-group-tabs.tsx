"use client";

import { cn } from "@/lib/utils";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import type { MuscleGroup } from "@/types";

export function MuscleGroupTabs({
  active,
  onChange,
  activeMuscleGroups,
}: {
  active: MuscleGroup | null;
  onChange: (group: MuscleGroup | null) => void;
  activeMuscleGroups: MuscleGroup[];
}) {
  return (
    <div className="flex gap-2 px-4 overflow-x-auto scrollbar-hide py-2">
      {activeMuscleGroups.map((group) => {
        const config = MUSCLE_GROUP_CONFIG[group];
        const isActive = active === group;
        return (
          <button
            key={group}
            onClick={() => onChange(isActive ? null : group)}
            className={cn(
              "px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-all",
              isActive
                ? `${config.bgColor} text-white`
                : `${config.color} bg-current/10 border border-current/25 hover:bg-current/20`
            )}
          >
            {config.label}
          </button>
        );
      })}
    </div>
  );
}
