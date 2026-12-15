"use client";

import Link from "next/link";
import type { JSX } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useStrengthComparison } from "@/hooks/use-analytics";
import { formatDateOnly } from "@/lib/date";
import { LB_PER_KG, MAX_REPS, RECENT_DAYS, toKg, type StrengthComparison } from "@/lib/strength-comparison";
import { liftEquivalentFor, type AgeBand, type WeightClass } from "@/lib/strength-groups";
import { ROUTES } from "@/constants";

const LIFT_NAMES = { squat: "squat", bench: "bench press", deadlift: "deadlift" } as const;

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}

function shortDate(date: string): string {
  return formatDateOnly(date, { day: "numeric", month: "short" });
}

function ageLabel({ from, to }: AgeBand): string {
  return to == null ? `${from}+` : `${from}–${to}`;
}

/** The weight class in the unit the user logs bodyweight in. */
function classLabel({ fromKg, toKg: upToKg }: WeightClass, unit: string): string {
  const inKg = toKg(1, unit) === 1;
  const show = (kg: number) => `${Math.round(inKg ? kg : kg * LB_PER_KG)}`;
  const u = inKg ? "kg" : "lb";
  if (upToKg == null) return `over ${show(fromKg)} ${u}`;
  if (fromKg === 0) return `up to ${show(upToKg)} ${u}`;
  return `${show(fromKg)}–${show(upToKg)} ${u}`;
}

type Props = { exerciseId: string; exerciseName: string; open: boolean };

/** Where the user's current lift sits among competitive lifters like them. */
export function StrengthComparisonCard({ exerciseId, exerciseName, open }: Props) {
  const comparable = liftEquivalentFor(exerciseName) !== null;
  const { data, isLoading } = useStrengthComparison(open && comparable ? exerciseId : null);
  if (!comparable) return null;
  if (isLoading) return <Skeleton className="h-[132px] w-full bg-white/[0.05] rounded-xl" />;

  const comparison = data?.comparison;
  if (!comparison || comparison.status === "too-young") return null;

  return (
    <section className="bg-card rounded-xl p-3 space-y-2" aria-label="Compared with lifters like you">
      <h3 className="text-xs text-muted-foreground">Compared with lifters like you</h3>
      {comparison.status === "ok" ? (
        <Comparison comparison={comparison} />
      ) : (
        <p className="text-sm">
          <Prompt comparison={comparison} lift={exerciseName.toLowerCase()} />
        </p>
      )}
    </section>
  );
}

function Prompt({
  comparison,
  lift,
}: {
  comparison: Exclude<StrengthComparison, { status: "ok" | "too-young" }>;
  lift: string;
}): JSX.Element {
  const link = "text-primary underline-offset-2 hover:underline";
  switch (comparison.status) {
    case "needs-profile": {
      const missing = comparison.missing.map((m) => (m === "sex" ? "sex" : "date of birth")).join(" and ");
      return (
        <>
          Add your {missing} on{" "}
          <Link href={ROUTES.PROFILE} className={link}>Profile</Link> to see how your {lift} compares with
          lifters your age and weight.
        </>
      );
    }
    case "needs-bodyweight":
      return (
        <>
          Log your weight on <Link href={ROUTES.MEASUREMENTS} className={link}>Body</Link> to see how your{" "}
          {lift} compares with lifters your weight.
        </>
      );
    case "unknown-weight-unit":
      return (
        <>
          Your latest weight on <Link href={ROUTES.MEASUREMENTS} className={link}>Body</Link>
          {` is in “${comparison.unit}”. Log it in kg or lb to see how your ${lift} compares.`}
        </>
      );
    case "no-recent-sets":
      return (
        <>
          Log a set of {MAX_REPS} reps or fewer to see how your {lift} compares. Only the last {RECENT_DAYS} days
          count.
        </>
      );
    case "small-group":
      return (
        <>
          Too few competitive lifters aged {ageLabel(comparison.group.ageBand)} in your weight class to compare
          with.
        </>
      );
  }
}

function Comparison({ comparison: c }: { comparison: Extract<StrengthComparison, { status: "ok" }> }) {
  const people = c.sex === "MALE" ? "men" : "women";
  const group = `raw competitive ${people} aged ${ageLabel(c.group.ageBand)} weighing ${classLabel(
    c.group.weightClass,
    c.bodyweight.unit,
  )}`;
  return (
    <>
      <div className="flex items-baseline gap-1.5">
        <span className="tabular-nums text-2xl font-bold">{ordinal(c.percentile)}</span>
        <span className="text-xs text-muted-foreground">
          {c.estimated ? "percentile, estimated" : "percentile"}
        </span>
      </div>
      <div
        className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden"
        role="img"
        aria-label={`${ordinal(c.percentile)} percentile`}
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${c.percentile}%` }} />
      </div>
      <p className="text-sm leading-snug">
        {c.estimated ? (
          <>
            Your estimated max of {Math.round(c.oneRepMax)} lb is roughly a {Math.round(c.liftOneRepMax)} lb{" "}
            {LIFT_NAMES[c.lift]}, which beats about {c.percentile}% of {group}.
          </>
        ) : (
          <>
            Your estimated max of {Math.round(c.oneRepMax)} lb beats {c.percentile}% of {group} (
            {c.group.n.toLocaleString()} lifters).
          </>
        )}
      </p>
      <p className="text-[11px] leading-snug text-muted-foreground">
        From {c.fromSet.weight} lb × {c.fromSet.reps} on {shortDate(c.fromSet.date)}, bodyweight{" "}
        {c.bodyweight.value} {c.bodyweight.unit} on {shortDate(c.bodyweight.date)}. Competitive lifters are
        stronger than most gym-goers.
      </p>
    </>
  );
}
