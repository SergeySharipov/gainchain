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
};

export default function ExerciseStatsChart({ data, metricKey, color }: Props) {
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
        <XAxis
          dataKey="date"
          tick={{ fill: "#9b9a9d", fontSize: 10 }}
          axisLine={{ stroke: "#38373a" }}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          tick={{ fill: "#9b9a9d", fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          domain={["auto", "auto"]}
        />
        <Tooltip
          contentStyle={{
            background: "#2d2c2e",
            border: "none",
            borderRadius: "14px",
            fontSize: "12px",
            fontVariantNumeric: "tabular-nums",
          }}
          labelStyle={{ color: "#f5f5f7" }}
          formatter={(value) => [value ?? 0, ""]}
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke="#5a595c"
          fill="none"
          strokeWidth={2}
          dot={{ fill: color, stroke: "none", r: 3.5 }}
          activeDot={{ fill: color, r: 4 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
