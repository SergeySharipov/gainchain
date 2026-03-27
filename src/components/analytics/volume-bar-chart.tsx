"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import type { MuscleGroup } from "@/types";

type VolumeData = {
  muscleGroup: string;
  sets: number;
  volume: number;
  target: number;
  percentage: number;
};

function getBarColor(percentage: number) {
  if (percentage >= 100) return "#22c55e";
  if (percentage >= 60) return "#00e5ff";
  if (percentage >= 30) return "#f59e0b";
  return "#ef4444";
}

export default function VolumeBarChart({ data }: { data: VolumeData[] }) {
  const chartData = data.map((d) => ({
    name: MUSCLE_GROUP_CONFIG[d.muscleGroup as MuscleGroup]?.label ?? d.muscleGroup,
    sets: d.sets,
    target: d.target,
    fill: getBarColor(d.percentage),
  }));

  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
        <XAxis
          dataKey="name"
          tick={{ fill: "#64748b", fontSize: 11 }}
          axisLine={{ stroke: "#1e293b" }}
          tickLine={false}
        />
        <YAxis
          tick={{ fill: "#64748b", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{
            background: "#0d2137",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "8px",
            fontSize: "12px",
            fontFamily: "var(--font-space-mono)",
          }}
          labelStyle={{ color: "#e2e8f0" }}
        />
        <Bar dataKey="sets" radius={[4, 4, 0, 0]} />
        <Bar
          dataKey="target"
          fill="transparent"
          stroke="#64748b"
          strokeDasharray="4 4"
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
