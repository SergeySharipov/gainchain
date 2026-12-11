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
};

export default function MeasurementChart({ data, color }: Props) {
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
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke="#5a595c"
          fill="none"
          strokeWidth={2}
          dot={{ fill: color, stroke: "none", r: 3.5 }}
          activeDot={{ fill: color, r: 3 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
