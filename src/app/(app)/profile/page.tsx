"use client";

import { useProfile, useUpdateProfile } from "@/hooks/use-profile";
import { useSession, signOut } from "next-auth/react";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { getLevelInfo } from "@/lib/btc-rewards";
import { LogOut, Trophy } from "lucide-react";
const ACHIEVEMENTS = [
  {
    type: "first_set",
    label: "First Set",
    icon: "🎯",
    desc: "Complete your first set",
  },
  {
    type: "week_warrior",
    label: "Week Warrior",
    icon: "🔥",
    desc: "Train 7 days in a row",
  },
  {
    type: "consistent_loader",
    label: "Consistent Loader",
    icon: "🏅",
    desc: "3x/week for 4 weeks",
  },
  {
    type: "hypertrophy_god",
    label: "Hypertrophy God",
    icon: "💎",
    desc: "Earn 2000+ BTC",
  },
  {
    type: "century_sets",
    label: "Century Club",
    icon: "💯",
    desc: "Complete 100 total sets",
  },
  {
    type: "volume_king",
    label: "Volume King",
    icon: "👑",
    desc: "Lift 100,000 LB total",
  },
];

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

  const totalBTC = profile?.totalBTC ?? 0;
  const levelInfo = getLevelInfo(totalBTC);
  const userAchievements = profile?.achievements ?? [];
  const unlockedTypes = new Set(
    userAchievements.map((a: { type: string }) => a.type),
  );

  const settings =
    typeof profile?.settings === "string"
      ? JSON.parse(profile.settings)
      : (profile?.settings ?? { showAICoach: true, weightUnit: "lb" });

  return (
    <div className="p-4 space-y-6">
      <h1 className="text-xl font-semibold">Profile</h1>

      {/* User Card */}
      <div className="glass rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-cyan/20 flex items-center justify-center text-2xl font-bold text-cyan">
            {session?.user?.name?.[0]?.toUpperCase() ?? "G"}
          </div>
          <div>
            <h2 className="font-semibold text-lg">
              {session?.user?.name ?? "Athlete"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {session?.user?.email}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center">
          <div>
            <div className="font-mono text-sm font-bold">
              {profile?.age ?? 29}
            </div>
            <div className="text-[10px] text-muted-foreground">AGE</div>
          </div>
          <div>
            <div className="font-mono text-sm font-bold">
              {profile?.weightKg ?? 67} kg
            </div>
            <div className="text-[10px] text-muted-foreground">WEIGHT</div>
          </div>
          <div>
            <div className="font-mono text-sm font-bold">
              {profile?.heightCm ?? 173} cm
            </div>
            <div className="text-[10px] text-muted-foreground">HEIGHT</div>
          </div>
        </div>
      </div>

      {/* BTC Balance */}
      <div className="glass rounded-xl p-5 space-y-3 border border-amber/20">
        <div className="text-center">
          <div className="text-xs text-amber/70 font-bold uppercase tracking-wider">
            GAINCHAIN BTC
          </div>
          <div className="font-mono text-4xl font-bold text-amber mt-1">
            {totalBTC.toLocaleString()}
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-violet font-semibold">
              Lv.{levelInfo.level} {levelInfo.title}
            </span>
            <span className="text-muted-foreground font-mono">
              {levelInfo.currentXP}/{levelInfo.xpForNextLevel}
            </span>
          </div>
          <Progress value={levelInfo.progress} className="h-2" />
        </div>
      </div>

      {/* Achievements */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber" />
          <h3 className="font-semibold text-sm">Achievements</h3>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {ACHIEVEMENTS.map((badge) => {
            const unlocked = unlockedTypes.has(badge.type);
            return (
              <div
                key={badge.type}
                className={`glass rounded-xl p-3 text-center space-y-1 ${
                  unlocked ? "" : "opacity-40 grayscale"
                }`}
              >
                <div className="text-2xl">{badge.icon}</div>
                <div className="text-[10px] font-semibold leading-tight">
                  {badge.label}
                </div>
              </div>
            );
          })}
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

        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm">Weight Unit</div>
            <div className="text-xs text-muted-foreground">
              Display weights in LB or KG
            </div>
          </div>
          <div className="flex gap-1">
            {["lb", "kg"].map((unit) => (
              <button
                key={unit}
                onClick={() =>
                  updateProfile.mutate({
                    settings: { ...settings, weightUnit: unit },
                  })
                }
                className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                  settings.weightUnit === unit
                    ? "bg-cyan text-navy"
                    : "bg-white/[0.05] text-muted-foreground"
                }`}
              >
                {unit}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Sign Out */}
      <Button
        variant="ghost"
        className="w-full text-destructive hover:text-destructive hover:bg-destructive/10"
        onClick={() => signOut({ callbackUrl: "/login" })}
      >
        <LogOut className="h-4 w-4 mr-2" />
        Sign Out
      </Button>
    </div>
  );
}
