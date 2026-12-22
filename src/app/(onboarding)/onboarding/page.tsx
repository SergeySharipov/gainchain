"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useProfile, useUpdateProfile } from "@/hooks/use-profile";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TargetPicker } from "@/components/streak/habit-card";
import { isWeeklyTarget, restDaysAllowed, suggestedWeeklyTarget } from "@/lib/habit";
import { clearPersistedQueryCache } from "@/lib/query-persister";
import { ROUTES } from "@/constants";

function OnboardingForm({
  initialTarget,
  settings,
}: {
  initialTarget: number | null;
  settings: Record<string, unknown>;
}) {
  const router = useRouter();
  // The form shows its own error message.
  const updateProfile = useUpdateProfile({ silentError: true });
  // Most people start at a few days a week, so Let's go is one tap.
  const [target, setTarget] = useState(initialTarget ?? suggestedWeeklyTarget(null));
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await updateProfile.mutateAsync({ settings: { ...settings, weeklyTarget: target } });
    } catch {
      setError("Couldn't save your goal. Check your connection and try again.");
      return;
    }
    // The app mounts its own query client from the saved cache, which may still
    // hold the profile from before the goal; drop it so Workout reads the new one.
    await clearPersistedQueryCache();
    router.push(ROUTES.HOME);
  }

  // Stays busy after saving, until the app replaces this page.
  const busy = updateProfile.isPending || updateProfile.isSuccess;
  const rest = restDaysAllowed(target);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-8 text-center">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">GainChain</h1>
          <p className="text-muted-foreground text-sm">Showing up is the whole game</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-card rounded-2xl p-8 space-y-6">
          <div className="space-y-1 text-left">
            <h2 className="text-lg font-semibold text-foreground">
              How many days a week will you train?
            </h2>
            <p className="text-sm text-muted-foreground">
              Pick what you can keep up. You can change it any time in Profile.
            </p>
          </div>

          <div className="space-y-3">
            <TargetPicker value={target} onPick={setTarget} />
            <p className="text-xs text-muted-foreground text-left">
              {target} {target === 1 ? "workout" : "workouts"} a week
              {rest > 0
                ? `, up to ${rest} rest ${rest === 1 ? "day" : "days"} in a row.`
                : ", every day."}
            </p>
          </div>

          {error && <p className="text-sm text-destructive text-left">{error}</p>}

          <Button
            type="submit"
            pending={busy}
            className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-semibold h-12 text-base"
          >
            {busy ? "Saving…" : "Let's go"}
          </Button>
        </form>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  const { data: profile, isLoading } = useProfile();
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-8 text-center">
          <h1 className="text-4xl font-bold tracking-tight">GainChain</h1>
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      </div>
    );
  }
  const saved = profile?.settings?.weeklyTarget;
  return (
    <OnboardingForm
      initialTarget={isWeeklyTarget(saved) ? saved : null}
      settings={profile?.settings ?? {}}
    />
  );
}
