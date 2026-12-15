import { diffDateOnlyDays } from "@/lib/date";
import { ageOn } from "@/lib/date-of-birth";
import { estimateOneRepMax } from "@/lib/strength";
import {
  ageBand,
  groupKey,
  weightClass,
  type AgeBand,
  type LiftEquivalent,
  type ReferenceLift,
  type Sex,
  type WeightClass,
} from "@/lib/strength-groups";

/** Strength is compared from sets in this many days up to today. */
export const RECENT_DAYS = 90;
/** Estimated 1RMs from sets with more reps than this are too rough to compare. */
export const MAX_REPS = 15;

export const LB_PER_KG = 2.20462262;

/** The shape of strength-norms.json (see scripts/build-strength-norms.ts). */
export type StrengthNorms = {
  source: string;
  /** YYYY-MM-DD the dataset was published. */
  datasetDate: string;
  population: string;
  percentiles: number[];
  /** By groupKey; only groups big enough to compare with are present. */
  groups: Record<string, { n: number; kg: number[] }>;
};

/** A completed set; weight in lb, as everywhere in the app. */
export type LoggedSet = { weight: number; reps: number; /** YYYY-MM-DD */ date: string };

export type Bodyweight = { value: number; unit: string; /** YYYY-MM-DD */ date: string };

export type StrengthComparison =
  | {
      status: "ok";
      lift: ReferenceLift;
      /** Compared through a ratio to `lift`, so only roughly. */
      estimated: boolean;
      /** 1 to 99: the share of the group this lift beats; a multiple of 5 when estimated. */
      percentile: number;
      /** Estimated 1RM in lb. */
      oneRepMax: number;
      /** The `lift` 1RM it stands for, in lb: oneRepMax itself unless estimated. */
      liftOneRepMax: number;
      /** The set the estimate comes from. */
      fromSet: LoggedSet;
      bodyweight: Bodyweight;
      age: number;
      sex: Sex;
      group: { ageBand: AgeBand; weightClass: WeightClass; n: number };
      source: { name: string; datasetDate: string; population: string };
    }
  | { status: "needs-profile"; missing: ("sex" | "dateOfBirth")[] }
  | { status: "needs-bodyweight" }
  /** The latest weight entry's unit isn't one toKg reads. */
  | { status: "unknown-weight-unit"; unit: string }
  | { status: "no-recent-sets" }
  | { status: "too-young" }
  | { status: "small-group"; group: { ageBand: AgeBand; weightClass: WeightClass } };

// Body units are free text, so accept the usual ways of writing kg and lb.
const KG_UNITS = new Set(["kg", "kgs", "kilo", "kilos", "kilogram", "kilograms", "kilogramme", "kilogrammes"]);
const LB_UNITS = new Set(["lb", "lbs", "pound", "pounds"]);

/** A bodyweight in kg, or null for a unit that isn't kg or lb. */
export function toKg(value: number, unit: string): number | null {
  const u = unit.trim().toLowerCase().replace(/\.$/, "");
  if (KG_UNITS.has(u)) return value;
  if (LB_UNITS.has(u)) return value / LB_PER_KG;
  return null;
}

/** The recent set with the best estimated 1RM, from sets of at most MAX_REPS. */
export function bestRecentSet(
  sets: LoggedSet[],
  today: string,
): (LoggedSet & { oneRepMax: number }) | null {
  let best: (LoggedSet & { oneRepMax: number }) | null = null;
  for (const set of sets) {
    if (set.weight <= 0 || set.reps < 1 || set.reps > MAX_REPS) continue;
    const age = diffDateOnlyDays(set.date, today);
    if (age < 0 || age > RECENT_DAYS) continue;
    const oneRepMax = estimateOneRepMax(set.weight, set.reps);
    if (!best || oneRepMax > best.oneRepMax) best = { ...set, oneRepMax };
  }
  return best;
}

/**
 * Where `value` falls among a group's stored percentile points, interpolated
 * between them and kept to 1-99: the points don't say how far beyond the
 * extremes a lift is.
 */
export function percentileOf(value: number, percentiles: number[], values: number[]): number {
  if (value <= values[0]) return percentiles[0];
  const last = values.length - 1;
  if (value >= values[last]) return percentiles[last];
  const i = values.findLastIndex((v) => v <= value);
  const t = (value - values[i]) / (values[i + 1] - values[i]);
  return Math.round(percentiles[i] + t * (percentiles[i + 1] - percentiles[i]));
}

export function compareStrength(
  input: {
    equivalent: LiftEquivalent;
    sex: Sex | null;
    /** YYYY-MM-DD */
    dateOfBirth: string | null;
    bodyweight: Bodyweight | null;
    sets: LoggedSet[];
    /** YYYY-MM-DD */
    today: string;
  },
  norms: StrengthNorms,
): StrengthComparison {
  const { equivalent, sex, dateOfBirth, bodyweight, sets, today } = input;
  const { lift, ratio } = equivalent;
  if (!sex || !dateOfBirth) {
    const missing: ("sex" | "dateOfBirth")[] = [];
    if (!sex) missing.push("sex");
    if (!dateOfBirth) missing.push("dateOfBirth");
    return { status: "needs-profile", missing };
  }
  const age = ageOn(dateOfBirth, today);
  const band = ageBand(age);
  if (!band) return { status: "too-young" };

  if (!bodyweight || bodyweight.value <= 0) return { status: "needs-bodyweight" };
  const bodyweightKg = toKg(bodyweight.value, bodyweight.unit);
  if (bodyweightKg == null) return { status: "unknown-weight-unit", unit: bodyweight.unit };

  const best = bestRecentSet(sets, today);
  if (!best) return { status: "no-recent-sets" };

  const cls = weightClass(sex, bodyweightKg);
  const group = norms.groups[groupKey(lift, sex, band, cls)];
  if (!group) return { status: "small-group", group: { ageBand: band, weightClass: cls } };

  const { oneRepMax, ...fromSet } = best;
  const liftOneRepMax = ratio ? Math.round((oneRepMax / ratio) * 10) / 10 : oneRepMax;
  const percentile = percentileOf(liftOneRepMax / LB_PER_KG, norms.percentiles, group.kg);
  return {
    status: "ok",
    lift,
    estimated: ratio !== undefined,
    // An estimate is too rough for single points: round it to the nearest 5.
    percentile: ratio ? Math.min(99, Math.max(1, Math.round(percentile / 5) * 5)) : percentile,
    oneRepMax,
    liftOneRepMax,
    fromSet,
    bodyweight,
    age,
    sex,
    group: { ageBand: band, weightClass: cls, n: group.n },
    source: { name: norms.source, datasetDate: norms.datasetDate, population: norms.population },
  };
}
