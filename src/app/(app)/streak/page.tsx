"use client";

import { useMomentum } from "@/hooks/use-streak";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, Minus, Zap } from "lucide-react";

function DotGrid({ dots }: { dots: boolean[] }) {
  // dots is 365 items, oldest first → show as a grid of 53 weeks × 7 days
  const cols = 53;
  // Pad front to align to week boundary (start from Sunday)
  const today = new Date();
  const dayOfWeek = today.getDay(); // 0 = Sun
  // We want last 365 days ending today, displayed in a 53-col × 7-row grid
  const startPad = (7 - ((365 - dayOfWeek - 1) % 7)) % 7;
  const padded = [...Array(startPad).fill(null), ...dots];

  return (
    <div
      className="grid gap-0.5"
      style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
    >
      {Array.from({ length: cols }).map((_, col) =>
        Array.from({ length: 7 }).map((_, row) => {
          const idx = col * 7 + row;
          const val = padded[idx];
          if (val === null)
            return (
              <div key={`${col}-${row}`} className="w-full aspect-square" />
            );
          return (
            <div
              key={`${col}-${row}`}
              className={`w-full aspect-square rounded-[2px] ${
                val ? "bg-cyan" : "bg-white/[0.06]"
              }`}
            />
          );
        }),
      )}
    </div>
  );
}

export default function MomentumPage() {
  const { data, isLoading } = useMomentum();

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-24 w-full bg-white/[0.05]" />
        <Skeleton className="h-40 w-full bg-white/[0.05]" />
        <Skeleton className="h-20 w-full bg-white/[0.05]" />
      </div>
    );
  }

  const momentum = data ?? {
    sessionsThisMonth: 0,
    sessionsLastMonth: 0,
    avgGapDays: null,
    daysSinceLast: null,
    dots: Array(365).fill(false),
  };

  const sessionDiff = momentum.sessionsThisMonth - momentum.sessionsLastMonth;
  const overdue =
    momentum.avgGapDays !== null &&
    momentum.daysSinceLast !== null &&
    momentum.daysSinceLast > momentum.avgGapDays;

  const now = new Date();
  const monthName = now.toLocaleString("en-US", { month: "long" });

  return (
    <div className="p-4 space-y-6">
      <h1 className="text-xl font-semibold">Momentum</h1>

      {/* Sessions this month + comparison */}
      <div className="glass rounded-xl p-5 space-y-3">
        <div className="text-xs text-muted-foreground">{monthName}</div>
        <div className="flex items-end gap-3">
          <div className="font-mono text-5xl font-bold text-foreground">
            {momentum.sessionsThisMonth}
          </div>
          <div className="pb-1 text-sm text-muted-foreground">sessions</div>
        </div>
        {momentum.sessionsLastMonth > 0 || momentum.sessionsThisMonth > 0 ? (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {sessionDiff > 0 ? (
              <>
                <TrendingUp className="h-3.5 w-3.5 text-green-400" />
                <span className="text-green-400">
                  +{sessionDiff} vs last month
                </span>
              </>
            ) : sessionDiff < 0 ? (
              <>
                <TrendingDown className="h-3.5 w-3.5 text-red-400" />
                <span className="text-red-400">
                  {sessionDiff} vs last month
                </span>
              </>
            ) : (
              <>
                <Minus className="h-3.5 w-3.5" />
                <span>Same as last month</span>
              </>
            )}
          </div>
        ) : null}
      </div>

      {/* Last trained + avg gap + nudge */}
      <div className="glass rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs text-muted-foreground">Last trained</div>
            <div className="font-mono text-2xl font-bold mt-0.5">
              {momentum.daysSinceLast === null
                ? "—"
                : momentum.daysSinceLast === 0
                  ? "Today"
                  : `${momentum.daysSinceLast}d ago`}
            </div>
          </div>
          {momentum.avgGapDays !== null && (
            <div className="text-right">
              <div className="text-xs text-muted-foreground">Avg gap</div>
              <div className="font-mono text-2xl font-bold mt-0.5">
                {momentum.avgGapDays}d
              </div>
            </div>
          )}
        </div>
        {overdue && (
          <div className="flex items-center gap-2 text-xs text-amber-400 border border-amber-400/20 rounded-lg px-3 py-2 bg-amber-400/5">
            <Zap className="h-3.5 w-3.5 shrink-0" />
            <span>
              You usually train every {momentum.avgGapDays} days — time to go!
            </span>
          </div>
        )}
      </div>

      {/* 90-day activity grid */}
      <div className="glass rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">Last 365 Days</h3>
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
            <span className="w-2 h-2 rounded-[2px] bg-white/[0.06] inline-block" />{" "}
            rest
            <span className="w-2 h-2 rounded-[2px] bg-cyan inline-block" />{" "}
            trained
          </div>
        </div>
        <DotGrid dots={momentum.dots} />
      </div>
    </div>
  );
}
