"use client";

import { cn } from "@/lib/utils";
import { ALL_MUSCLE_GROUPS, MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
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
              "px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all",
              isActive
                ? `${config.bgColor} text-white`
                : `${config.color} bg-transparent border border-current opacity-70 hover:opacity-100`
            )}
          >
            {config.label}
          </button>
        );
      })}
    </div>
  );
}
