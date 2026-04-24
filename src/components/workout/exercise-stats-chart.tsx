"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { ExerciseStatsChartPoint } from "@/hooks/use-analytics";
import { formatDateOnly } from "@/lib/date";

type Props = {
  data: ExerciseStatsChartPoint[];
  metricKey: keyof ExerciseStatsChartPoint;
  color: string;
  gradientId: string;
};

export default function ExerciseStatsChart({ data, metricKey, color, gradientId }: Props) {
  const chartData = data.map((d) => ({
    date: formatDateOnly(d.date, {
      month: "short",
      day: "numeric",
    }),
    value: d[metricKey] as number,
  }));

  return (
    <ResponsiveContainer width="100%" height={180}>
      <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.3} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="date"
          tick={{ fill: "#64748b", fontSize: 10 }}
          axisLine={{ stroke: "#1e293b" }}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          tick={{ fill: "#64748b", fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          domain={["auto", "auto"]}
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
          formatter={(value) => [value ?? 0, ""]}
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke={color}
          fill={`url(#${gradientId})`}
          strokeWidth={2}
          dot={false}
          activeDot={{ fill: color, r: 4 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
