"use client";

import { useState } from "react";
import { useUpdateProfile } from "@/hooks/use-profile";
import { VALIDATION } from "@/constants";

/** What the user is training for, in their own words; the AI coach reads it. */
export function FocusCard({ focus }: { focus: string | null }) {
  const updateProfile = useUpdateProfile();
  const [draft, setDraft] = useState(focus ?? "");
  const changed = draft.trim() !== (focus ?? "");

  return (
    <div className="bg-card rounded-xl p-5 space-y-3">
      <div>
        <h3 className="font-semibold text-sm">My focus</h3>
        <p className="text-xs text-muted-foreground">
          What you&apos;re training for, in your own words. The AI coach weighs its feedback by it.
        </p>
      </div>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        maxLength={VALIDATION.FOCUS_MAX_LENGTH}
        rows={4}
        placeholder="e.g. Bring my waist down a few cm while building muscle. Strength itself doesn't matter to me."
        aria-label="My focus"
        className="w-full bg-white/[0.05] border border-border rounded-xl px-3 py-2.5 text-base sm:text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-1 focus:ring-primary/50"
      />
      {changed && (
        <button
          type="button"
          onClick={() => {
            setDraft(draft.trim());
            updateProfile.mutate({ focus: draft.trim() || null });
          }}
          disabled={updateProfile.isPending}
          className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm disabled:opacity-40 active:scale-[0.98] transition-transform"
        >
          Save focus
        </button>
      )}
    </div>
  );
}
