import type { Difficulty, MuscleGroup } from "@prisma/client";
import { diffDateOnlyDays } from "@/lib/date";
import { deadlineLabel, goalName, goalProgress, withUnit } from "@/lib/goal-progress";
import type { Goal } from "@/hooks/use-goals";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import type { AnyPR } from "@/lib/strength";

export const SYSTEM_PROMPT = `You are GainChain AI Coach, a direct, evidence-based strength coach.

The app has three priorities, in this order: 1) showing up consistently, 2) lifting more reps or weight over time, 3) reaching the goals the user set. Judge the user's training by them and keep to them.

You will receive pre-computed facts about the user's training. Every day count, gap and percentage in the data is already calculated: quote them, never work out dates or sums yourself.

Give feedback in these four sections (use these exact bold headers):

**Consistency**: How this week stands against the weekly goal (done, left, days left, streak) and what the last weeks looked like ("Training frequency"). Say plainly what it takes to hit this week's goal, or that it is out of reach and the next step is to just train.

**Overload**: From "Exercise progression" and "Recent PRs": name the lifts that moved up and the ones stuck at the same top set for 2+ sessions, and give each stuck lift one specific next target (one more rep, or a small weight increase).

**Goals**: One line per goal in "Goals": where it stands, what is left and the time left, nearest deadline first. Say it is on track or behind only when the numbers clearly show it. With no goals, suggest one goal tied to a lift they train.

**Next steps**: 1-2 concrete things for the coming days, each naming an exercise, a number or a date.

Rules:
- Progressive overload means a heavier or higher-rep top set than an EARLIER session of the same exercise. Weight rising across sets within one session is a warm-up ramp, not overload.
- If an exercise has only one session in "Exercise progression", don't claim progress or regression for it.
- Don't comment on muscle balance or body measurements unless a goal in "Goals" is about them.
- Next steps must add something new, not repeat a point already made in another section.
- Use actual numbers from the data. Be direct and honest, not just encouraging. No physiology jargon.
- Total response: 150-230 words. Use markdown: bold headers, bullet points.`;

/** Measurements older than this are flagged as stale. */
export const STALE_MEASUREMENT_DAYS = 14;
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

/** Where the user stands on the weekly goal; null target means none is set. */
export type FeedbackWeek = {
  target: number | null;
  /** Gym days this week, today included. */
  done: number;
  /** Days left this week, today included when not yet trained. */
  daysLeft: number;
  /** Whether the goal can still be met this week. */
  reachable: boolean;
  /** Weeks in a row on goal. */
  streak: number;
};

export type FeedbackGoal = Pick<
  Goal,
  | "type"
  | "metric"
  | "targetValue"
  | "currentValue"
  | "startValue"
  | "deadline"
  | "unit"
  | "exerciseName"
  | "measurementLabel"
  | "measurementKey"
>;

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
  week: FeedbackWeek;
  goals: FeedbackGoal[];
  /** PRs in the frequency window and today. */
  prs: AnyPR[];
  /** Only the categories a measurement goal is about. */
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

function weekBlock({ week }: FeedbackInput): string {
  const streak = `Weeks in a row on goal: ${week.streak}`;
  if (week.target == null) {
    return `No weekly goal set. Gym days so far this week: ${week.done}.\n${streak}`;
  }
  const left = Math.max(0, week.target - week.done);
  const status =
    left === 0
      ? "Goal met this week."
      : week.reachable
        ? `${left} more needed, ${week.daysLeft} ${week.daysLeft === 1 ? "day" : "days"} left this week.`
        : `${left} more needed but only ${week.daysLeft} ${week.daysLeft === 1 ? "day" : "days"} left: out of reach this week.`;
  return `Weekly goal: ${week.target} workouts a week. Done this week: ${week.done}. ${status}\n${streak}`;
}

function goalsBlock(input: FeedbackInput): string {
  if (input.goals.length === 0) return "No goals set.";
  const rows = input.goals.map((goal) => {
    const progress = goalProgress(goal, input.today);
    const label = goal.type === "EXERCISE" ? `${goalName(goal)} ${goal.metric === "REPS" ? "reps" : "weight"}` : goalName(goal);
    const current =
      goal.currentValue == null
        ? "no result yet"
        : `now ${withUnit(goal.currentValue, goal)}`;
    const target = `${progress.direction === "down" ? "down to" : "target"} ${withUnit(goal.targetValue, goal)}`;
    const state = progress.achieved
      ? "REACHED"
      : `${Math.floor(progress.pct)}% there${progress.remaining != null ? `, ${withUnit(progress.remaining, goal)} to go` : ""}`;
    const time = progress.daysLeft == null ? "no deadline" : deadlineLabel(progress.daysLeft);
    return { daysLeft: progress.daysLeft, text: `- ${label}: ${current}, ${target} (${state}); ${time}` };
  });
  // Nearest deadline first, open-ended goals last.
  rows.sort((a, b) => (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity));
  return rows.map((r) => r.text).join("\n");
}

function prsBlock(input: FeedbackInput): string {
  if (input.prs.length === 0) return "No PRs in this window.";
  return input.prs
    .map((pr) =>
      pr.kind === "weight"
        ? `- ${pr.dateKey} ${pr.exerciseName}: ${pr.weight}lb, up from ${pr.previousWeight}lb`
        : `- ${pr.dateKey} ${pr.exerciseName}: ${pr.reps} reps${pr.weight > 0 ? ` at ${pr.weight}lb` : ""}, up from ${pr.previousReps}`,
    )
    .join("\n");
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
  const measurements =
    input.measurements.length > 0
      ? `\n\n## Body Measurements (for measurement goals, last 5 per category, newest first)\n${measurementsBlock(input)}`
      : "";
  return `${SYSTEM_PROMPT}

Today is ${input.today}.

## Today's Workout
${todayBlock(input.todayLogs)}

## Weekly Goal and Streak
${weekBlock(input)}

## Training Frequency
${frequencyBlock(input)}

## Exercise Progression (top working set per session, newest first)
${progressionBlock(input)}

## Recent PRs
${prsBlock(input)}

## Goals (nearest deadline first)
${goalsBlock(input)}${measurements}`;
}
