"use client";

import { useProfile, useUpdateProfile } from "@/hooks/use-profile";
import { useSession } from "next-auth/react";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { LogOut, Pencil } from "lucide-react";

export default function ProfilePage() {
  const { data: session } = useSession();
  const { data: profile, isLoading } = useProfile();
  const updateProfile = useUpdateProfile();

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-32 w-full bg-white/[0.05]" />
        <Skeleton className="h-24 w-full bg-white/[0.05]" />
        <Skeleton className="h-48 w-full bg-white/[0.05]" />
      </div>
    );
  }

  const settings =
    typeof profile?.settings === "string"
      ? JSON.parse(profile.settings)
      : (profile?.settings ?? { showAICoach: true });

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

      {/* Settings */}
      <div className="glass rounded-xl p-5 space-y-4">
        <h3 className="font-semibold text-sm">Settings</h3>

        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm">AI Coach</div>
            <div className="text-xs text-muted-foreground">
              Show tips after sets
            </div>
          </div>
          <Switch
            checked={settings.showAICoach}
            onCheckedChange={(checked) =>
              updateProfile.mutate({
                settings: { ...settings, showAICoach: checked },
              })
            }
          />
        </div>

      </div>

      {/* Sign Out */}
      <Button
        variant="ghost"
        className="w-full text-destructive hover:text-destructive hover:bg-destructive/10"
        onClick={() => signOut({ callbackUrl: "/sign-in" })}
      >
        <LogOut className="h-4 w-4 mr-2" />
        Sign Out
      </Button>
    </div>
  );
}
