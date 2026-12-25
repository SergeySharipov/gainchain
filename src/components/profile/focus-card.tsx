"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useUpdateProfile } from "@/hooks/use-profile";
import { FOCUS_CHOICES, formatFocus, parseFocus, toggleAim } from "@/lib/focus-choices";
import { cn } from "@/lib/utils";
import { VALIDATION } from "@/constants";

/** What the user is training for: aims picked in order, and a note if they want one. The AI coach reads both. */
export function FocusCard({ focus }: { focus: string | null }) {
  const updateProfile = useUpdateProfile();
  const [saved] = useState(() => parseFocus(focus));
  const [aims, setAims] = useState(saved.aims);
  const [note, setNote] = useState(saved.note);
  const draft = formatFocus({ aims, note });
  const changed = draft !== formatFocus(parseFocus(focus));

  return (
    <div className="bg-card rounded-xl p-5 space-y-4">
      <div>
        <h3 className="font-semibold text-sm">My focus</h3>
        <p id="focus-order" className="text-xs text-muted-foreground">
          What are you training for? Tap in order of importance: 1 matters most.
        </p>
      </div>
      <div role="group" aria-label="My focus" aria-describedby="focus-order" className="flex flex-wrap gap-2">
        {FOCUS_CHOICES.map((choice) => {
          const rank = aims.indexOf(choice) + 1;
          return (
            <button
              key={choice}
              type="button"
              aria-pressed={rank > 0}
              aria-label={rank > 0 ? `${choice}, number ${rank}` : choice}
              onClick={() => setAims(toggleAim(aims, choice))}
              className={cn(
                "flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                rank > 0
                  ? "bg-white/15 border-white/30 text-foreground"
                  : "bg-white/[0.04] border-white/[0.08] text-muted-foreground",
              )}
            >
              {rank > 0 && <span className="font-bold tabular-nums text-primary">{rank}</span>}
              {choice}
            </button>
          );
        })}
      </div>
      <div className="space-y-1.5">
        <label htmlFor="focus-note" className="block text-xs text-muted-foreground">
          Note (optional)
        </label>
        <textarea
          id="focus-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={VALIDATION.FOCUS_NOTE_MAX_LENGTH}
          rows={2}
          placeholder="e.g. Mostly upper body, 45 minutes at most."
          aria-describedby="focus-privacy"
          className="w-full bg-white/[0.05] border border-border rounded-xl px-3 py-2.5 text-base sm:text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-1 focus:ring-primary/50"
        />
        <p id="focus-privacy" className="text-xs text-muted-foreground">
          Sent to our AI provider with your workouts and measurements, so leave out anything private.
        </p>
      </div>
      {changed && (
        <Button
          type="button"
          onClick={() => {
            setNote(note.trim());
            updateProfile.mutate({ focus: draft });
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
