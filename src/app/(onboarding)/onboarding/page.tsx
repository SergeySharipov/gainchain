"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useProfile, useUpdateProfile } from "@/hooks/use-profile";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { VALIDATION, ROUTES } from "@/constants";

function OnboardingForm({
  initialDob,
  initialHeight,
  hasExisting,
}: {
  initialDob: string;
  initialHeight: string;
  hasExisting: boolean;
}) {
  const router = useRouter();
  // The form shows its own error message.
  const updateProfile = useUpdateProfile({ silentError: true });
  const [dob, setDob] = useState(initialDob);
  const [heightCm, setHeightCm] = useState(initialHeight);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!dob) {
      setError("Enter your date of birth.");
      return;
    }
    const dobDate = new Date(dob);
    const now = new Date();
    const ageYears =
      (now.getTime() - dobDate.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
    if (ageYears < VALIDATION.AGE_MIN || ageYears > VALIDATION.AGE_MAX) {
      setError("Enter a valid date of birth.");
      return;
    }

    const heightNum = parseFloat(heightCm);
    if (
      !heightNum ||
      heightNum < VALIDATION.HEIGHT_CM_MIN ||
      heightNum > VALIDATION.HEIGHT_CM_MAX
    ) {
      setError("Enter a valid height in cm.");
      return;
    }

    try {
      await updateProfile.mutateAsync({
        dateOfBirth: dob,
        heightCm: heightNum,
      });
    } catch {
      setError("Couldn't save your stats. Check your connection and try again.");
      return;
    }
    router.push(hasExisting ? ROUTES.PROFILE : ROUTES.HOME);
  }

  const maxDob = new Date();
  maxDob.setFullYear(maxDob.getFullYear() - VALIDATION.AGE_MIN);
  const minDob = new Date();
  minDob.setFullYear(minDob.getFullYear() - VALIDATION.AGE_MAX);

  return (
    <div className="min-h-screen bg-navy flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-8 text-center">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold font-mono text-cyan">GainChain</h1>
          <p className="text-muted-foreground text-sm">
            {hasExisting ? "Update your stats" : "Let's set up your profile"}
          </p>
        </div>

        <div className="glass rounded-2xl p-8 space-y-6">
          <div className="space-y-1 text-left">
            <h2 className="text-lg font-semibold text-foreground">
              Your stats
            </h2>
            <p className="text-sm text-muted-foreground">
              Used to personalise your experience
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1 text-left">
              <Label htmlFor="dob">Date of Birth</Label>
              <Input
                id="dob"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                max={maxDob.toISOString().slice(0, 10)}
                min={minDob.toISOString().slice(0, 10)}
                required
              />
            </div>

            <div className="space-y-1 text-left">
              <Label htmlFor="height">Height (cm)</Label>
              <Input
                id="height"
                inputMode="decimal"
                placeholder="e.g. 175"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                min={VALIDATION.HEIGHT_CM_MIN}
                max={VALIDATION.HEIGHT_CM_MAX}
                required
              />
            </div>

            {error && <p className="text-sm text-red-400 text-left">{error}</p>}

            <Button
              type="submit"
              disabled={updateProfile.isPending}
              className="w-full bg-cyan text-navy hover:bg-cyan/90 font-semibold h-12 text-base"
            >
              {updateProfile.isPending
                ? "Saving…"
                : hasExisting
                  ? "Save changes"
                  : "Let's go"}
            </Button>

            {hasExisting && (
              <Link
                href={ROUTES.PROFILE}
                className="block text-center text-sm text-muted-foreground hover:text-foreground"
              >
                Cancel
              </Link>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  const { data: profile, isLoading } = useProfile();
  if (isLoading) {
    return (
      <div className="min-h-screen bg-navy flex items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-8 text-center">
          <h1 className="text-4xl font-bold font-mono text-cyan">GainChain</h1>
          <Skeleton className="h-72 w-full rounded-2xl bg-white/[0.05]" />
        </div>
      </div>
    );
  }
  return (
    <OnboardingForm
      initialDob={profile?.dateOfBirth?.slice(0, 10) ?? ""}
      initialHeight={profile?.heightCm ? String(profile.heightCm) : ""}
      hasExisting={!!profile?.dateOfBirth}
    />
  );
}
