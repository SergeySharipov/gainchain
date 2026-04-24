"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useProfile, useUpdateProfile } from "@/hooks/use-profile";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VALIDATION, ROUTES } from "@/constants";

type Profile = NonNullable<ReturnType<typeof useProfile>["data"]>;

function OnboardingForm({ profile }: { profile: Profile | undefined }) {
  const router = useRouter();
  const updateProfile = useUpdateProfile();
  const [age, setAge] = useState(profile?.age ? String(profile.age) : "");
  const [weightKg, setWeightKg] = useState(
    profile?.weightKg ? String(profile.weightKg) : "",
  );
  const [heightCm, setHeightCm] = useState(
    profile?.heightCm ? String(profile.heightCm) : "",
  );
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const ageNum = parseInt(age);
    const weightNum = parseFloat(weightKg);
    const heightNum = parseFloat(heightCm);

    if (!ageNum || ageNum < VALIDATION.AGE_MIN || ageNum > VALIDATION.AGE_MAX) {
      setError("Enter a valid age.");
      return;
    }
    if (
      !weightNum ||
      weightNum < VALIDATION.WEIGHT_KG_MIN ||
      weightNum > VALIDATION.WEIGHT_KG_MAX
    ) {
      setError("Enter a valid weight in kg.");
      return;
    }
    if (
      !heightNum ||
      heightNum < VALIDATION.HEIGHT_CM_MIN ||
      heightNum > VALIDATION.HEIGHT_CM_MAX
    ) {
      setError("Enter a valid height in cm.");
      return;
    }

    const isEditing = !!profile?.age;
    await updateProfile.mutateAsync({
      age: ageNum,
      weightKg: weightNum,
      heightCm: heightNum,
    });
    router.push(isEditing ? ROUTES.PROFILE : ROUTES.HOME);
  }

  return (
    <div className="min-h-screen bg-navy flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-8 text-center">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold font-mono text-cyan">GainChain</h1>
          <p className="text-muted-foreground text-sm">
            {profile?.age ? "Update your stats" : "Let's set up your profile"}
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
              <Label htmlFor="age">Age</Label>
              <Input
                id="age"
                placeholder="e.g. 25"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                min={VALIDATION.AGE_MIN}
                max={VALIDATION.AGE_MAX}
                required
              />
            </div>

            <div className="space-y-1 text-left">
              <Label htmlFor="weight">Weight (kg)</Label>
              <Input
                id="weight"
                placeholder="e.g. 75"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                min={VALIDATION.WEIGHT_KG_MIN}
                max={VALIDATION.WEIGHT_KG_MAX}
                step={0.1}
                required
              />
            </div>

            <div className="space-y-1 text-left">
              <Label htmlFor="height">Height (cm)</Label>
              <Input
                id="height"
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
                : profile?.age
                  ? "Save changes"
                  : "Let's go"}
            </Button>

            {profile?.age && (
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
  if (isLoading) return null;
  return <OnboardingForm profile={profile} />;
}
