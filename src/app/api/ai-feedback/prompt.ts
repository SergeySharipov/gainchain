import type { Difficulty, MuscleGroup } from "@prisma/client";
import { diffDateOnlyDays } from "@/lib/date";
import { deadlineLabel, goalName, goalProgress, withUnit } from "@/lib/goal-progress";
import type { Goal } from "@/hooks/use-goals";
import type { AnyPR } from "@/lib/strength";

/** Below this many sessions with working sets, there is nothing to compare yet. */
export const NEW_USER_SESSIONS = 3;
/** Goals that fit the base word budget; each one past it adds GOAL_WORDS. */
const BASE_GOALS = 2;
const GOAL_WORDS = 20;

const SECTIONS = {
  consistency: `**Consistency**: How this week stands against the weekly goal (done, left, days left, streak) and what the last weeks looked like ("Training frequency"). Say plainly what it takes to hit this week's goal, or that it is out of reach and the next step is to just train.`,
  overload: `**Overload**: From "Exercise progression" and "Recent PRs": name the lifts marked "up", and give each lift marked "same top set" or "down" one specific next target (one more rep or a small weight increase; for a lift that went down, matching its earlier top set). Today's sets are in there, marked (today).`,
  goals: `**Goals**: One line per goal in "Goals": where it stands, what is left and the time left, nearest deadline first. Say it is on pace or behind pace only where its line says so. With no goals, suggest one goal tied to a lift they train.`,
  nextSteps: `**Next steps**: The plan for the next 1-2 sessions: which day, and which 1-2 lifts at what target. Reusing a target from above is fine; repeating anything else is not.`,
};

/** Sessions with a working set, today included, capped at the history fetched. */
function sessionsLogged(input: FeedbackInput): number {
  const today = input.todayLogs.some(({ sets }) => topSet(sets) != null) ? 1 : 0;
  return input.history.length + today;
}

/**
 * The coach's instructions, sent as the system instruction. A new user gets
 * no Overload section and a shorter reply; the word budget grows with goals.
 */
export function feedbackSystemPrompt(input: FeedbackInput): string {
  const sessions = sessionsLogged(input);
  const isNew = sessions < NEW_USER_SESSIONS;
  const sections = isNew
    ? [SECTIONS.consistency, SECTIONS.goals, SECTIONS.nextSteps]
    : [SECTIONS.consistency, SECTIONS.overload, SECTIONS.goals, SECTIONS.nextSteps];
  const extra = Math.max(0, input.goals.length - BASE_GOALS) * GOAL_WORDS;
  const [min, max] = isNew ? [100, 160] : [150, 230];
  const newUser = isNew
    ? `\n\nThis user has logged ${sessions === 1 ? "1 session" : `${sessions} sessions`} so far: too few to judge progress, so there is no Overload section. Focus on building the habit.`
    : "";

  return `You are GainChain AI Coach, a direct, evidence-based strength coach.

The app has three priorities, in this order: 1) showing up consistently, 2) lifting more reps or weight over time, 3) reaching the goals the user set. Judge the user's training by them and keep to them.

You will receive pre-computed facts about the user's training. Every day count, gap and percentage in the data is already calculated: quote them, never work out dates or sums yourself.${newUser}

Give feedback in these ${sections.length === 4 ? "four" : "three"} sections (use these exact bold headers):

${sections.join("\n\n")}

Rules:
- Each lift's trend in "Exercise progression" (in brackets at the end) is already worked out: use it as given, never compare sets yourself.
- If an exercise has only one session in "Exercise progression", don't claim progress or regression for it.
- Don't comment on muscle balance or body measurements unless a goal in "Goals" is about them.
- Use actual numbers from the data. Be direct and honest, not just encouraging. No physiology jargon.
- Total response: ${min}-${max + extra} words. Use markdown: bold headers, bullet points.`;
}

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
  | "startDate"
  | "deadline"
  | "unit"
  | "exerciseName"
  | "measurementLabel"
  | "measurementKey"
> & {
  /**
   * Where the goal started from, for its pace: the starting reading for a
   * measurement goal, the best result before the start day for an exercise
   * goal. Null when unknown.
   */
  baseline: number | null;
};

export type FeedbackInput = {
  /** YYYY-MM-DD. */
  today: string;
  /** Today's logs, completed or planned; only completed working sets count. */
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
  return set.weight ? `${set.weight}lb×${amount}` : isTimeBased ? amount : `${amount} reps`;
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

const sameSet = (a: FeedbackSet, b: FeedbackSet) =>
  (a.weight ?? 0) === (b.weight ?? 0) && (a.reps ?? 0) === (b.reps ?? 0);

/**
 * How the newest top set compares with the ones before it, newest first:
 * heavier, or as heavy for more reps, is up.
 */
export function liftTrend(tops: FeedbackSet[], isTimeBased: boolean): string {
  if (tops.length < 2) return "only one session, no comparison";
  const [now, last] = tops;
  let run = 1;
  while (run < tops.length && sameSet(tops[run], now)) run++;
  if (run > 1) return `same top set ${run} sessions running`;

  const weight = (now.weight ?? 0) - (last.weight ?? 0);
  const reps = (now.reps ?? 0) - (last.reps ?? 0);
  if (weight > 0 || (weight === 0 && reps > 0)) return "up from last time";
  if (weight < 0 && reps > 0) return `down from last time (lighter, ${isTimeBased ? "longer" : "more reps"})`;
  return "down from last time";
}

function daysAgo(date: string, today: string): string {
  const days = diffDateOnlyDays(date, today);
  return days === 1 ? "1 day ago" : `${days} days ago`;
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
  const { today } = input;
  const sessions = [{ date: today, logs: input.todayLogs }, ...input.history];
  const byExercise = new Map<
    string,
    { name: string; isTimeBased: boolean; tops: { date: string; set: FeedbackSet }[] }
  >();
  for (const session of sessions) {
    for (const { exercise, sets } of session.logs) {
      const top = topSet(sets);
      if (!top) continue;
      let entry = byExercise.get(exercise.id);
      if (!entry) {
        entry = { name: exercise.name, isTimeBased: exercise.isTimeBased, tops: [] };
        byExercise.set(exercise.id, entry);
      }
      entry.tops.push({ date: session.date, set: top });
    }
  }
  if (byExercise.size === 0) return "No working sets recorded.";

  return [...byExercise.values()]
    .map(({ name, isTimeBased, tops }) => {
      const shown = tops
        .slice(0, PROGRESSION_ENTRIES)
        .map(({ date, set }) => `${date}${date === today ? " (today)" : ""} ${formatSet(set, isTimeBased)}`);
      const trend = liftTrend(
        tops.map((t) => t.set),
        isTimeBased,
      );
      return `- ${name}: ${shown.join(" | ")} (${trend})`;
    })
    .join("\n");
}

function weekBlock({ week }: FeedbackInput): string {
  if (week.target == null) return `No weekly goal set. Gym days so far this week: ${week.done}.`;
  const streak = `Weeks in a row on goal: ${week.streak}`;
  const left = Math.max(0, week.target - week.done);
  const status =
    left === 0
      ? "Goal met this week."
      : week.reachable
        ? `${left} more needed, ${week.daysLeft} ${week.daysLeft === 1 ? "day" : "days"} left this week.`
        : `${left} more needed but only ${week.daysLeft} ${week.daysLeft === 1 ? "day" : "days"} left: out of reach this week.`;
  return `Weekly goal: ${week.target} workouts a week. Done this week: ${week.done}. ${status}\n${streak}`;
}

/**
 * On pace when the share of the way from the baseline to the target is at
 * least the share of the time from the start day to the deadline. Null with
 * no deadline, no baseline or result, or outside that time.
 */
export function goalPace(goal: FeedbackGoal, today: string): string | null {
  if (!goal.deadline || goal.baseline == null || goal.currentValue == null) return null;
  const total = diffDateOnlyDays(goal.startDate, goal.deadline);
  const elapsed = diffDateOnlyDays(goal.startDate, today);
  const span = goal.targetValue - goal.baseline;
  if (total <= 0 || elapsed <= 0 || elapsed > total || span === 0) return null;

  const way = Math.max(0, Math.min(100, ((goal.currentValue - goal.baseline) / span) * 100));
  const time = (elapsed / total) * 100;
  const verdict = way >= time ? "on pace" : "behind pace";
  return `${verdict}: ${Math.floor(way)}% of the way from ${withUnit(goal.baseline, goal)} with ${Math.floor(time)}% of the time gone`;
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
    const pace = progress.achieved ? null : goalPace(goal, input.today);
    return {
      daysLeft: progress.daysLeft,
      text: `- ${label}: ${current}, ${target} (${state}); ${time}${pace ? `; ${pace}` : ""}`,
    };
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

/** The facts for the model; the instructions go separately, as the system instruction. */
export function buildFeedbackPrompt(input: FeedbackInput): string {
  const measurements =
    input.measurements.length > 0
      ? `\n\n## Body Measurements (for measurement goals, last 5 per category, newest first)\n${measurementsBlock(input)}`
      : "";
  return `Today is ${input.today}.

## Weekly Goal and Streak
${weekBlock(input)}

## Training Frequency
${frequencyBlock(input)}

## Exercise Progression (top working set per session, newest first, with the trend)
${progressionBlock(input)}

## Recent PRs
${prsBlock(input)}

## Goals (nearest deadline first)
${goalsBlock(input)}${measurements}`;
}
