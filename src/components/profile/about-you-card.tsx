"use client";

import { useState } from "react";
import { useUpdateProfile, type UserProfile } from "@/hooks/use-profile";
import { localDateString } from "@/lib/date";
import { dateOfBirthToSave, latestDateOfBirth } from "@/lib/date-of-birth";
import { cn } from "@/lib/utils";
import { VALIDATION } from "@/constants";

const SEXES = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
] as const;

/**
 * Sex and date of birth: they pick the group a lift is compared with. Tapping
 * the selected sex clears it. The date of birth is saved once the field loses
 * focus: typing passes through dates nobody means (year 0019, month 01 on the
 * way to 12), and a half-typed date reads as empty.
 */
export function AboutYouCard({ profile }: { profile: UserProfile | undefined }) {
  const updateProfile = useUpdateProfile();
  const saved = profile?.dateOfBirth?.slice(0, 10) ?? null;
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <div className="bg-card rounded-xl p-5 space-y-4">
      <div>
        <h3 className="font-semibold text-sm">About you</h3>
        <p className="text-xs text-muted-foreground">
          Used to compare your lifts with lifters your age and weight.
        </p>
      </div>
      <div role="radiogroup" aria-label="Sex" className="flex gap-2">
        {SEXES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={profile?.sex === value}
            onClick={() => updateProfile.mutate({ sex: profile?.sex === value ? null : value })}
            className={cn(
              "h-9 flex-1 rounded-lg border text-sm font-semibold transition-colors",
              profile?.sex === value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:border-primary/50",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">Date of birth ({VALIDATION.AGE_MIN}+)</span>
        <input
          type="date"
          value={draft ?? saved ?? ""}
          max={latestDateOfBirth(localDateString())}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => {
            const save = dateOfBirthToSave(e.target.value, e.target.validity.badInput, saved, localDateString());
            if (save !== undefined) updateProfile.mutate({ dateOfBirth: save });
            setDraft(null);
          }}
          className="bg-white/[0.05] border border-border rounded-lg px-3 py-1.5 text-base sm:text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
        />
      </label>
    </div>
  );
}
