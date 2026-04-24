"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { MeasurementPoint } from "@/hooks/use-measurements";
import { formatDateOnly } from "@/lib/date";

type Props = {
  data: MeasurementPoint[];
  color: string;
  gradientId: string;
};

export default function MeasurementChart({ data, color, gradientId }: Props) {
  const chartData = data.map((d) => ({
    date: formatDateOnly(d.date, {
      month: "short",
      year: "2-digit",
    }),
    value: d.value,
  }));

  return (
    <ResponsiveContainer width="100%" height={140}>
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
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke={color}
          fill={`url(#${gradientId})`}
          strokeWidth={2}
          dot={false}
          activeDot={{ fill: color, r: 3 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
