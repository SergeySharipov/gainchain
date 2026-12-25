"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useUpdateProfile } from "@/hooks/use-profile";
import { FOCUS_CHOICES, focusRank, toggleFocusChoice } from "@/lib/focus-choices";
import { cn } from "@/lib/utils";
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
          What you&apos;re training for. It shapes your AI feedback and workout plans.
        </p>
      </div>
      <div className="space-y-2">
        <p id="focus-order" className="text-xs text-foreground">
          Tap in order of importance: 1 matters most. Or write your own.
        </p>
        <div role="group" aria-label="Common aims" aria-describedby="focus-order" className="flex flex-wrap gap-2">
          {FOCUS_CHOICES.map((choice) => {
            const rank = focusRank(draft, choice);
            const next = toggleFocusChoice(draft, choice, VALIDATION.FOCUS_MAX_LENGTH);
            return (
              <button
                key={choice}
                type="button"
                aria-pressed={rank != null}
                aria-label={rank != null ? `${choice}, number ${rank}` : choice}
                disabled={next == null}
                onClick={() => next != null && setDraft(next)}
                className={cn(
                  "flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                  rank != null
                    ? "bg-white/15 border-white/30 text-foreground"
                    : "bg-white/[0.04] border-white/[0.08] text-muted-foreground",
                )}
              >
                {rank != null && <span className="font-bold tabular-nums text-primary">{rank}</span>}
                {choice}
              </button>
            );
          })}
        </div>
      </div>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        maxLength={VALIDATION.FOCUS_MAX_LENGTH}
        rows={4}
        placeholder="e.g. Build muscle, mostly upper body. I care more about size than how much I lift."
        aria-label="My focus"
        className="w-full bg-white/[0.05] border border-border rounded-xl px-3 py-2.5 text-base sm:text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-1 focus:ring-primary/50"
      />
      <p className="text-xs text-muted-foreground">
        Sent to our AI provider with your workouts and measurements, so leave out anything private.
      </p>
      {changed && (
        <Button
          type="button"
          onClick={() => {
            setDraft(draft.trim());
            updateProfile.mutate({ focus: draft.trim() || null });
          }}
          pending={updateProfile.isPending}
          className="h-10 w-full rounded-xl"
        >
          Save focus
        </Button>
      )}
    </div>
  );
}
