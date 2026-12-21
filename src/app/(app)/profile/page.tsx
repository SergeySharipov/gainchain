"use client";

import { useProfile, useUpdateProfile } from "@/hooks/use-profile";
import { useMomentum, useStreak } from "@/hooks/use-streak";
import { StreakLine, TargetPicker, WeekProgressBlock } from "@/components/streak/habit-card";
import { FocusCard } from "@/components/profile/focus-card";
import { DeleteAccount } from "@/components/profile/delete-account";
import { AboutYouCard } from "@/components/profile/about-you-card";
import { localDateString } from "@/lib/date";
import { isWeeklyTarget, restDaysAllowed, suggestedWeeklyTarget, weekStreak } from "@/lib/habit";
import { useSession } from "next-auth/react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { ROUTES } from "@/constants";
import { LegalLinks } from "@/components/layout/legal-links";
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

  return (
    <div className="p-4 space-y-6">
      <header className="page-bar -mx-4 -mt-4 px-4 pt-5 pb-3 flex h-9 box-content items-center">
        <h1 className="text-lg font-bold leading-tight">Profile</h1>
      </header>

      {/* User Card */}
      <div className="bg-card rounded-xl p-5 space-y-4">
        <div>
          <h2 className="font-semibold text-lg">
            {session?.user?.name ?? "Athlete"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {session?.user?.email}
          </p>
        </div>
      </div>

      <FocusCard focus={profile?.focus ?? null} />

      <AboutYouCard profile={profile} />

      {/* Weekly goal */}
      {(() => {
        const saved = profile?.settings?.weeklyTarget;
        const target = isWeeklyTarget(saved) ? saved : null;
        const today = localDateString();
        const gymDayDates = momentum?.gymDayDates ?? [];
        const rest = target != null ? restDaysAllowed(target) : 0;
        const suggestion = suggestedWeeklyTarget(momentum?.typicalGapDays ?? null);
        return (
          <div className="bg-card rounded-xl p-5 space-y-4">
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
                  Your streak uses it from Sunday; this week still counts {streak.weeklyGoal}.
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
              <div className="space-y-3 border-t border-border pt-4">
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

      <DeleteAccount />

      <LegalLinks className="justify-center text-xs text-muted-foreground" />
    </div>
  );
}
