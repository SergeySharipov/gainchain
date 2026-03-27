"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts";

type ProgressData = {
  week: string;
  volume: number;
  sets: number;
  sessions: number;
};

export default function ProgressLineChart({ data }: { data: ProgressData[] }) {
  const chartData = data.map((d, i) => ({
    name: `W${i + 1}`,
    volume: d.volume,
    sets: d.sets,
  }));

  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">
        Not enough data yet. Keep training!
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="volumeGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00e5ff" stopOpacity={0.3} />
            <stop offset="100%" stopColor="#00e5ff" stopOpacity={0} />
          </linearGradient>
        </defs>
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
        <Area
          type="monotone"
          dataKey="volume"
          stroke="#00e5ff"
          fill="url(#volumeGradient)"
          strokeWidth={2}
          dot={{ fill: "#00e5ff", r: 3 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
