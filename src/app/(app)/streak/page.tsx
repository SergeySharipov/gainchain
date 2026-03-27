"use client";

import { useStreak } from "@/hooks/use-streak";
import { WeekTracker } from "@/components/streak/week-tracker";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { getStreakMultiplier } from "@/lib/btc-rewards";
import { Flame, Zap, Info } from "lucide-react";

export default function StreakPage() {
  const { data, isLoading } = useStreak();

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-20 w-full bg-white/[0.05]" />
        <Skeleton className="h-40 w-full bg-white/[0.05]" />
      </div>
    );
  }

  const streak = data ?? {
    weekDays: Array(7).fill(false),
    daysThisWeek: 0,
    currentStreak: 0,
    meetsWeeklyGoal: false,
  };

  const multiplier = getStreakMultiplier(streak.daysThisWeek);
  const goalProgress = Math.min((streak.daysThisWeek / 3) * 100, 100);

  return (
    <div className="p-4 space-y-6">
      <h1 className="text-xl font-semibold">Weekly Streak</h1>

      {/* Week Tracker */}
      <div className="glass rounded-xl p-5 space-y-4">
        <WeekTracker weekDays={streak.weekDays} />
      </div>

      {/* Streak Counter */}
      <div className="glass rounded-xl p-5 text-center space-y-2">
        <Flame className="h-8 w-8 text-amber mx-auto" />
        <div className="font-mono text-5xl font-bold text-foreground">
          {streak.currentStreak}
        </div>
        <div className="text-sm text-muted-foreground">
          {streak.currentStreak === 1 ? "week streak" : "week streak"}
        </div>
      </div>

      {/* Weekly Goal */}
      <div className="glass rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">Weekly Goal</h3>
          <span className="font-mono text-sm text-cyan">
            {streak.daysThisWeek}/3 days
          </span>
        </div>
        <Progress value={goalProgress} className="h-2" />
        {streak.meetsWeeklyGoal && (
          <div className="flex items-center gap-2 text-xs text-green-400">
            <span>Goal met this week!</span>
          </div>
        )}
      </div>

      {/* Multiplier */}
      <div className="glass rounded-xl p-5 space-y-2">
        <div className="flex items-center gap-2">
          <Zap className="h-5 w-5 text-amber" />
          <h3 className="font-semibold text-sm">Streak Multiplier</h3>
        </div>
        <div className="font-mono text-3xl font-bold text-amber">
          {multiplier}x
        </div>
        <p className="text-xs text-muted-foreground">
          Applied to all BTC rewards this week
        </p>
      </div>

      {/* Huberman Tip */}
      <div className="glass rounded-xl p-4 border-l-4 border-violet">
        <div className="flex items-start gap-2">
          <Info className="h-4 w-4 text-violet mt-0.5 shrink-0" />
          <p className="text-xs text-muted-foreground">
            3 sessions/week optimizes nervous system recovery and hypertrophy
            signaling. Your CNS needs 48-72h between intense sessions for
            optimal motor unit recruitment.
          </p>
        </div>
      </div>
    </div>
  );
}
