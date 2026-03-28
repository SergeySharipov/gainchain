"use client";

import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import type { MuscleGroup } from "@/types";

type VolumeData = {
  muscleGroup: string;
  sets: number;
  volume: number;
  target: number;
  percentage: number;
};

const MUSCLE_COLORS: Record<string, string> = {
  BACK: "#3b82f6",
  BICEPS: "#ef4444",
  CHEST: "#f97316",
  LEGS: "#22c55e",
  SHOULDERS: "#a855f7",
  ABS: "#eab308",
};

const MUSCLE_EMOJIS: Record<string, string> = {
  BACK: "🔷",
  BICEPS: "💪",
  CHEST: "🫁",
  LEGS: "🦵",
  SHOULDERS: "🔺",
  ABS: "⚡",
};

export default function VolumeBarChart({ data }: { data: VolumeData[] }) {
  if (data.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-muted-foreground">
        No data this week yet
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {data.map((d) => {
        const label = MUSCLE_GROUP_CONFIG[d.muscleGroup as MuscleGroup]?.label ?? d.muscleGroup;
        const color = MUSCLE_COLORS[d.muscleGroup] ?? "#64748b";
        const emoji = MUSCLE_EMOJIS[d.muscleGroup] ?? "•";
        const pct = Math.min(d.percentage, 100);

        return (
          <div key={d.muscleGroup} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-medium">
                <span>{emoji}</span>
                <span>{label}</span>
              </span>
              <span className="font-mono text-muted-foreground">
                <span style={{ color }}>{d.sets}</span>
                <span className="text-muted-foreground/50"> / {d.target} sets</span>
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${pct}%`,
                  background: pct >= 100
                    ? `linear-gradient(90deg, ${color}, #22c55e)`
                    : color,
                  opacity: 0.85,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
