"use client";

import { useState } from "react";
import { Check, Copy, Trophy } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import { WeekDone } from "@/components/streak/week-summary";
import { useStreak } from "@/hooks/use-streak";
import { winLine } from "@/lib/win";
import { formatDateOnly, localDateString } from "@/lib/date";
import { useSessionSummary, type SessionPr } from "@/hooks/use-workout-session";
import { computePacing, fmtDuration } from "./session-summary";
import type { WorkoutSessionWithDetails } from "@/types";

const lb = (n: number) => Math.round(n).toLocaleString();

/** "135 lb", or "9 reps at 135 lb" for a rep PR ("45 s" for a timed one). */
function prLabel(pr: SessionPr) {
  if (pr.kind === "weight") return `${pr.weight} lb`;
  const amount = pr.isTimeBased ? `${pr.reps} s` : `${pr.reps} reps`;
  return pr.weight > 0 ? `${amount} at ${pr.weight} lb` : amount;
}

function prGain(pr: SessionPr) {
  return pr.kind === "weight"
    ? Math.round((pr.weight - pr.previousWeight) * 10) / 10
    : pr.reps - pr.previousReps;
}

export function WorkoutCompleteSheet({
  session,
  open,
  onOpenChange,
}: {
  session: WorkoutSessionWithDetails | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: summary } = useSessionSummary(session?.id, open);
  const { data: streak } = useStreak();
  const [copied, setCopied] = useState(false);

  if (!session) return null;

  const rows = session.exerciseLogs
    .map((log) => {
      const done = log.sets.filter((s) => s.completed);
      const volume = done.reduce(
        (a, s) => a + (s.weight ?? 0) * (s.reps ?? 0),
        0,
      );
      const top = done.reduce<(typeof done)[number] | null>(
        (best, s) => (!best || (s.weight ?? 0) > (best.weight ?? 0) ? s : best),
        null,
      );
      return {
        log,
        sets: done.length,
        reps: done.reduce((a, s) => a + (s.reps ?? 0), 0),
        volume,
        top,
      };
    })
    .filter((r) => r.sets > 0);

  const totals = rows.reduce(
    (a, r) => ({
      sets: a.sets + r.sets,
      reps: a.reps + r.reps,
      volume: a.volume + r.volume,
    }),
    { sets: 0, reps: 0, volume: 0 },
  );
  const pacing = computePacing(session);
  const groups = Array.from(
    new Set(rows.map((r) => r.log.exercise.muscleGroup)),
  );
  const prs = summary?.prs ?? [];
  const sessionDate = new Date(session.date).toISOString().slice(0, 10);
  const dateLabel = formatDateOnly(sessionDate, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  const copyText = () => {
    const lines = [
      `Workout · ${dateLabel}`,
      `${rows.length} exercises · ${totals.sets} sets · ${totals.reps} reps · ${lb(totals.volume)} lb` +
        (pacing ? ` · ${fmtDuration(pacing.elapsed)}` : ""),
      "",
      ...rows.map(
        (r) =>
          `${r.log.exercise.name}: ${r.sets} sets` +
          (r.top?.weight
            ? `, top ${r.top.weight} lb × ${r.top.reps ?? 0}`
            : ""),
      ),
      ...(prs.length
        ? [
            "",
            "PRs: " + prs.map((p) => `${p.exerciseName} ${prLabel(p)}`).join(", "),
          ]
        : []),
    ];
    navigator.clipboard
      ?.writeText(lines.join("\n"))
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {});
  };

  const tiles = [
    { label: "Duration", value: pacing ? fmtDuration(pacing.elapsed) : "—" },
    { label: "Volume", value: `${lb(totals.volume)} lb` },
    { label: "Sets", value: String(totals.sets) },
    { label: "Reps", value: String(totals.reps) },
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="pb-safe max-h-[85vh] flex flex-col overflow-hidden"
      >
        <SheetHeader>
          <SheetTitle>Workout complete</SheetTitle>
          <p className="text-xs text-muted-foreground">{dateLabel}</p>
        </SheetHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-2">
          {rows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No completed sets yet. Complete a set to see your summary.
            </p>
          ) : (
            <>
              <p className="text-center text-base font-semibold text-primary">
                {winLine({
                  isToday: sessionDate === localDateString(),
                  weeklyGoal: streak?.weeklyGoal ?? null,
                  daysThisWeek: streak?.daysThisWeek ?? 0,
                  currentStreak: streak?.currentStreak ?? 0,
                  prCount: prs.length,
                  sets: totals.sets,
                  elapsedMs: pacing?.elapsed ?? null,
                })}
              </p>

              <WeekDone today={localDateString()} isToday={sessionDate === localDateString()} />

              <div className="grid grid-cols-2 gap-2">
                {tiles.map((t) => (
                  <div key={t.label} className="bg-card rounded-xl px-3 py-2.5">
                    <div className="tabular-nums text-xl font-bold">
                      {t.value}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {t.label}
                    </div>
                  </div>
                ))}
              </div>

              {pacing &&
                (pacing.avgSet != null || pacing.avgExercise != null) && (
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {pacing.avgSet != null && (
                      <>
                        <span className="font-semibold text-foreground">
                          {fmtDuration(pacing.avgSet)}
                        </span>{" "}
                        avg between sets
                      </>
                    )}
                    {pacing.avgSet != null &&
                      pacing.avgExercise != null &&
                      " · "}
                    {pacing.avgExercise != null && (
                      <>
                        <span className="font-semibold text-foreground">
                          {fmtDuration(pacing.avgExercise)}
                        </span>{" "}
                        avg between exercises
                      </>
                    )}
                  </p>
                )}

              <div className="flex flex-wrap gap-1.5">
                {groups.map((g) => {
                  const c = MUSCLE_GROUP_CONFIG[g];
                  return (
                    <span
                      key={g}
                      className={`${c.color} rounded-full border border-current/25 bg-current/10 px-2.5 py-0.5 text-[11px] font-semibold`}
                    >
                      {c.label}
                    </span>
                  );
                })}
              </div>

              {prs.length > 0 && (
                <section aria-label="Personal records">
                  <h3 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-primary">
                    <Trophy className="h-4 w-4" />
                    {prs.length === 1 ? "New PR" : `${prs.length} new PRs`}
                  </h3>
                  <ul className="space-y-1">
                    {prs.map((p) => (
                      <li
                        key={p.exerciseId}
                        className="flex items-baseline justify-between text-sm"
                      >
                        <span>{p.exerciseName}</span>
                        <span className="tabular-nums">
                          <span className="font-bold">{prLabel(p)}</span>{" "}
                          <span className="text-xs text-success">
                            +{prGain(p)}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section aria-label="Exercises">
                <h3 className="mb-1.5 text-sm font-semibold">Exercises</h3>
                <ul className="divide-y divide-border">
                  {rows.map((r) => (
                    <li key={r.log.id} className="py-2">
                      <div className="text-sm font-medium">
                        {r.log.exercise.name}
                      </div>
                      <div className="tabular-nums text-xs text-muted-foreground">
                        {r.sets} sets
                        {r.top?.weight
                          ? ` · top ${r.top.weight} lb × ${r.top.reps ?? 0}`
                          : ""}
                        {r.volume > 0 ? ` · ${lb(r.volume)} lb` : ""}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </div>

        <div className="flex gap-2 px-4 pt-2">
          {rows.length > 0 && (
            <Button variant="outline" className="flex-1" onClick={copyText}>
              {copied ? (
                <Check className="mr-1.5 h-4 w-4" />
              ) : (
                <Copy className="mr-1.5 h-4 w-4" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
          )}
          <Button
            className="flex-1 bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
            onClick={() => onOpenChange(false)}
          >
            Done
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
