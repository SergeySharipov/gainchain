import type { Difficulty, MuscleGroup } from "@prisma/client";
import { diffDateOnlyDays } from "@/lib/date";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";

export const SYSTEM_PROMPT = `You are GainChain AI Coach, a direct, evidence-based strength coach.

You will receive pre-computed facts about the user's training. Every day count and gap in the data is already calculated: quote them, never work out dates yourself.

Give feedback in these four sections (use these exact bold headers):

**Today's Plan**: If today's workout is empty, recommend muscle groups and 2-3 exercises using "Muscle group recency" (longest-untrained first, ignoring groups the user never trains). If today already has exercises, briefly comment on the selection.

**Progress Check**: Analyse body measurements: trends, and any category marked stale (quote its day count).

**Training Patterns**: Assess frequency from "Training frequency" only, muscle group balance, and progressive overload from "Exercise progression" only.

**Actionable Tips**: 2-3 concrete things to do in the next 1-2 weeks, each naming an exercise, a number or a date.

Rules:
- Progressive overload means a heavier or higher-rep top set than an EARLIER session of the same exercise. Weight rising across sets within one session is a warm-up ramp, not overload.
- If an exercise has only one session in "Exercise progression", don't claim progress or regression for it.
- Tips must add something new, not repeat a point already made in another section.
- Use actual numbers from the data. Be direct and honest, not just encouraging. No physiology jargon.
- Total response: 180-260 words. Use markdown: bold headers, bullet points for tips.`;

/** Measurements older than this are flagged as stale. */
export const STALE_MEASUREMENT_DAYS = 14;
/** Sessions shown set-by-set; older sessions only feed the summaries. */
export const DETAILED_SESSIONS = 6;
/** Top sets listed per exercise in "Exercise progression". */
const PROGRESSION_ENTRIES = 3;

export type FeedbackSet = {
  weight: number | null;
  reps: number | null;
  difficulty: Difficulty | null;
  completed: boolean;
};

export type FeedbackLog = {
  exercise: { id: string; name: string; muscleGroup: MuscleGroup; isTimeBased: boolean };
  sets: FeedbackSet[];
};

export type FeedbackSession = {
  /** YYYY-MM-DD gym day. */
  date: string;
  logs: FeedbackLog[];
};

export type FeedbackMeasurement = {
  label: string;
  /** Newest first. */
  entries: { date: string; value: number; unit: string }[];
};

export type FeedbackInput = {
  /** YYYY-MM-DD. */
  today: string;
  /** Today's logs, completed or planned. */
  todayLogs: FeedbackLog[];
  /** Past sessions with completed sets, newest first. Only completed sets. */
  history: FeedbackSession[];
  /** Distinct gym days in the frequency window, oldest first. */
  gymDays: string[];
  /** Length of the frequency window ending yesterday. */
  frequencyWindowDays: number;
  measurements: FeedbackMeasurement[];
};

function formatSet(set: FeedbackSet, isTimeBased: boolean): string {
  const amount = `${set.reps ?? 0}${isTimeBased ? "s" : ""}`;
  const base = set.weight ? `${set.weight}lb×${amount}` : isTimeBased ? amount : `${amount} reps`;
  return set.difficulty === "WARMUP" ? `${base} (warm-up)` : base;
}

/** Heaviest working set, ties broken by reps; warm-ups never count. */
export function topSet(sets: FeedbackSet[]): FeedbackSet | null {
  let best: FeedbackSet | null = null;
  for (const set of sets) {
    if (!set.completed || set.difficulty === "WARMUP") continue;
    if (
      !best ||
      (set.weight ?? 0) > (best.weight ?? 0) ||
      ((set.weight ?? 0) === (best.weight ?? 0) && (set.reps ?? 0) > (best.reps ?? 0))
    ) {
      best = set;
    }
  }
  return best;
}

function daysAgo(date: string, today: string): string {
  const days = diffDateOnlyDays(date, today);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

function todayBlock(logs: FeedbackLog[]): string {
  if (logs.length === 0) return "Empty: no exercises logged yet.";
  return logs
    .map(({ exercise, sets }) => {
      const done = sets.filter((s) => s.completed);
      const label = `- ${exercise.name} (${MUSCLE_GROUP_CONFIG[exercise.muscleGroup].label})`;
      if (done.length === 0) return `${label}: planned, no sets done yet`;
      return `${label}: ${done.map((s) => formatSet(s, exercise.isTimeBased)).join(", ")}`;
    })
    .join("\n");
}

function frequencyBlock(input: FeedbackInput): string {
  const { gymDays, frequencyWindowDays, today } = input;
  const header = `Gym days in the last ${frequencyWindowDays} days (before today): ${gymDays.length}`;
  if (gymDays.length === 0) return `${header}.`;

  const gaps = gymDays.slice(1).map((d, i) => diffDateOnlyDays(gymDays[i], d));
  const lines = [
    header,
    `Dates: ${gymDays.join(", ")}`,
    `Last gym day: ${gymDays[gymDays.length - 1]} (${daysAgo(gymDays[gymDays.length - 1], today)})`,
  ];
  if (gaps.length > 0) lines.push(`Longest gap between gym days: ${Math.max(...gaps)} days`);
  return lines.join("\n");
}

function recencyBlock(input: FeedbackInput): string {
  const lastTrained = new Map<MuscleGroup, string>();
  for (const session of input.history) {
    for (const log of session.logs) {
      if (!lastTrained.has(log.exercise.muscleGroup)) {
        lastTrained.set(log.exercise.muscleGroup, session.date);
      }
    }
  }
  if (lastTrained.size === 0) return "No training history.";

  const oldest = input.history[input.history.length - 1].date;
  const trained = [...lastTrained.entries()]
    .sort(([, a], [, b]) => a.localeCompare(b))
    .map(([group, date]) => `- ${MUSCLE_GROUP_CONFIG[group].label}: ${date} (${daysAgo(date, input.today)})`);
  const untrained = (Object.keys(MUSCLE_GROUP_CONFIG) as MuscleGroup[])
    .filter((g) => !lastTrained.has(g))
    .map((g) => MUSCLE_GROUP_CONFIG[g].label);

  const lines = [...trained];
  if (untrained.length > 0) {
    lines.push(`- Not trained since at least ${oldest}: ${untrained.join(", ")}`);
  }
  return lines.join("\n");
}

function progressionBlock(input: FeedbackInput): string {
  const byExercise = new Map<string, { name: string; isTimeBased: boolean; tops: string[] }>();
  for (const session of input.history) {
    for (const { exercise, sets } of session.logs) {
      const top = topSet(sets);
      if (!top) continue;
      let entry = byExercise.get(exercise.id);
      if (!entry) {
        entry = { name: exercise.name, isTimeBased: exercise.isTimeBased, tops: [] };
        byExercise.set(exercise.id, entry);
      }
      if (entry.tops.length < PROGRESSION_ENTRIES) {
        entry.tops.push(`${session.date} ${formatSet(top, exercise.isTimeBased)}`);
      }
    }
  }
  if (byExercise.size === 0) return "No working sets recorded.";

  return [...byExercise.values()]
    .map(({ name, tops }) => {
      const note = tops.length === 1 ? " (only one session, no comparison)" : "";
      return `- ${name}: ${tops.join(" | ")}${note}`;
    })
    .join("\n");
}

function sessionsBlock(input: FeedbackInput): string {
  const detailed = input.history.slice(0, DETAILED_SESSIONS);
  if (detailed.length === 0) return "No prior workout history.";
  return detailed
    .map(({ date, logs }) => {
      const exercises = logs
        .map(({ exercise, sets }) => {
          const done = sets.map((s) => formatSet(s, exercise.isTimeBased)).join(", ");
          return `  - ${exercise.name} (${MUSCLE_GROUP_CONFIG[exercise.muscleGroup].label}): ${done}`;
        })
        .join("\n");
      return `${date}:\n${exercises}`;
    })
    .join("\n\n");
}

function measurementsBlock(input: FeedbackInput): string {
  const withEntries = input.measurements.filter((m) => m.entries.length > 0);
  if (withEntries.length === 0) return "No body measurements recorded.";
  return withEntries
    .map(({ label, entries }) => {
      const age = diffDateOnlyDays(entries[0].date, input.today);
      const status =
        age > STALE_MEASUREMENT_DAYS ? `STALE: last logged ${age} days ago` : `last logged ${daysAgo(entries[0].date, input.today)}`;
      const rows = entries.map((e) => `  ${e.date}: ${e.value} ${e.unit}`).join("\n");
      return `${label} (${status}):\n${rows}`;
    })
    .join("\n\n");
}

export function buildFeedbackPrompt(input: FeedbackInput): string {
  return `${SYSTEM_PROMPT}

Today is ${input.today}.

## Today's Workout
${todayBlock(input.todayLogs)}

## Training Frequency
${frequencyBlock(input)}

## Muscle Group Recency (longest untrained first)
${recencyBlock(input)}

## Exercise Progression (top working set per session, newest first)
${progressionBlock(input)}

## Last ${DETAILED_SESSIONS} Sessions (completed sets only)
${sessionsBlock(input)}

## Body Measurements (last 5 per category, newest first)
${measurementsBlock(input)}`;
}
