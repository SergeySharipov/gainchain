"use client";

import { useProfile, useUpdateProfile } from "@/hooks/use-profile";
import { useMomentum, useStreak } from "@/hooks/use-streak";
import { LevelBar, StreakLine, TargetPicker, WeekProgressBlock } from "@/components/streak/habit-card";
import { localDateString } from "@/lib/date";
import { isWeeklyTarget, restDaysAllowed, suggestedWeeklyTarget, weekStreak } from "@/lib/habit";
import { useSession } from "next-auth/react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { LogOut, Pencil } from "lucide-react";
import { ROUTES } from "@/constants";
import { clearPersistedQueryCache } from "@/lib/query-persister";

export default function ProfilePage() {
  const { data: session } = useSession();
  const { data: profile, isLoading } = useProfile();
  const updateProfile = useUpdateProfile();
  const { data: momentum } = useMomentum();
  const { data: streak } = useStreak();

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-32 w-full bg-white/[0.05]" />
        <Skeleton className="h-24 w-full bg-white/[0.05]" />
        <Skeleton className="h-48 w-full bg-white/[0.05]" />
      </div>
    );
  }

  const age = profile?.dateOfBirth
    ? (() => {
        const dob = new Date(profile.dateOfBirth);
        const now = new Date();
        let a = now.getFullYear() - dob.getFullYear();
        const m = now.getMonth() - dob.getMonth();
        if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) a--;
        return a;
      })()
    : null;

  return (
    <div className="p-4 space-y-6">
      <h1 className="text-xl font-semibold">Profile</h1>

      {/* User Card */}
      <div className="glass rounded-xl p-5 space-y-4">
        <div>
          <h2 className="font-semibold text-lg">
            {session?.user?.name ?? "Athlete"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {session?.user?.email}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center items-center">
          <div>
            <div className="font-mono text-sm font-bold">
              {age ?? "—"}
            </div>
            <div className="text-[10px] text-muted-foreground">AGE</div>
          </div>
          <div>
            <div className="font-mono text-sm font-bold">
              {profile?.heightCm != null ? `${profile.heightCm} cm` : "—"}
            </div>
            <div className="text-[10px] text-muted-foreground">HEIGHT</div>
          </div>
          <div className="flex justify-center">
            <Link
              href="/onboarding"
              className="text-muted-foreground hover:text-cyan"
            >
              <Pencil className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Level: earned only by showing up */}
      {streak && (
        <section aria-label="Level" className="glass rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div>
              <div className="font-mono text-sm font-bold text-cyan">{streak.level}</div>
              <div className="text-[10px] text-muted-foreground">LEVEL</div>
            </div>
            <div>
              <div className="font-mono text-sm font-bold">{streak.xp.toLocaleString("en-US")}</div>
              <div className="text-[10px] text-muted-foreground">TOTAL XP</div>
            </div>
            <div>
              <div className="font-mono text-sm font-bold">{streak.weeksOnGoal}</div>
              <div className="text-[10px] text-muted-foreground">WEEKS ON GOAL</div>
            </div>
          </div>
          <LevelBar streak={streak} />
          <p className="text-[11px] text-muted-foreground">
            10 XP for each gym day, 20 more for each week you meet your goal.
          </p>
        </section>
      )}

      {/* Weekly goal */}
      {(() => {
        const saved = profile?.settings?.weeklyTarget;
        const target = isWeeklyTarget(saved) ? saved : null;
        const today = localDateString();
        const gymDayDates = momentum?.gymDayDates ?? [];
        const rest = target != null ? restDaysAllowed(target) : 0;
        const suggestion = suggestedWeeklyTarget(momentum?.typicalGapDays ?? null);
        return (
          <div className="glass rounded-xl p-5 space-y-4">
            <div>
              <h3 className="font-semibold text-sm">Weekly goal</h3>
              <p className="text-xs text-muted-foreground">
                {target != null
                  ? `${target} ${target === 1 ? "workout" : "workouts"} a week${
                      rest > 0 ? `, up to ${rest} rest ${rest === 1 ? "day" : "days"} in a row` : ", every day"
                    }.`
                  : `How many days a week do you want to train? Tap a number to set it${
                      momentum?.typicalGapDays != null ? `; ${suggestion} would match your recent rhythm` : ""
                    }.`}
              </p>
              {target != null && streak?.weeklyGoal != null && streak.weeklyGoal !== target && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Streaks and XP use it from Sunday; this week still counts {streak.weeklyGoal}.
                </p>
              )}
            </div>
            <TargetPicker
              value={target}
              onPick={(n) =>
                updateProfile.mutate({ settings: { ...profile?.settings, weeklyTarget: n } })
              }
            />
            {target != null && momentum && (
              <div className="space-y-3 border-t border-glass-border pt-4">
                <WeekProgressBlock today={today} gymDayDates={gymDayDates} target={target} />
                <div className="flex justify-center text-xs text-muted-foreground">
                  <StreakLine streak={streak?.currentStreak ?? weekStreak(gymDayDates, today, target)} />
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Sign Out */}
      <Button
        variant="ghost"
        className="w-full text-destructive hover:text-destructive hover:bg-destructive/10"
        onClick={async () => {
          await clearPersistedQueryCache();
          await signOut({ callbackUrl: ROUTES.SIGN_IN });
        }}
      >
        <LogOut className="h-4 w-4 mr-2" />
        Sign Out
      </Button>
    </div>
  );
}
