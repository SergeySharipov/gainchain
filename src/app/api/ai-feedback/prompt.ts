import type { Difficulty, LoadType, MuscleGroup } from "@prisma/client";
import { diffDateOnlyDays, parseDateOnlyUTC } from "@/lib/date";
import { deadlineLabel, goalName, goalProgress, withUnit } from "@/lib/goal-progress";
import type { Goal } from "@/hooks/use-goals";
import type { AnyPR } from "@/lib/strength";

/** Below this many sessions with working sets, there is nothing to compare yet. */
export const NEW_USER_SESSIONS = 3;

const SECTIONS = {
  summary: `**Summary**: 1-2 sentences with your verdict: what is going best and the one thing to put first now. Take a position.`,
  consistency: `**Consistency**: 2 sentences: whether this week's goal is met, still within reach (and what it takes) or out of reach (then the next step is just to train), and what the pattern of the last weeks shows ("Training Frequency"), with one practical fix if it is a problem. Mention a streak only when the data has a "Weeks in a row on goal" line, with exactly that number: never count weeks from the dates.`,
  overload: `**Overload**: From "Exercise Progression", "Latest Sessions" and "Recent PRs". One sentence on the lifts marked "up", with any PR. Then the 2-3 lifts marked "same top set" or "down" that matter most (stuck longest, or tied to a goal), one bullet each, 1-2 short sentences: what the sets show, the likely reason when the data supports one (reps falling off across sets, every set hard, few sets a week, an unusually long gap), and the top set to aim for next time. That is one more rep or a small weight increase for a stuck lift, and working back to its earlier top set for one that went down; if it has been stuck for 4 sessions or more, suggest changing something else too, such as the rep range or one more set. Today's sets are in there, marked (today).`,
  volume: `**Volume**: From "Working Sets per Muscle Group". 1-2 sentences on the one muscle group that most needs a change (too little work, a sharp drop, or far more than the rest): its set count and what to add or cut, by at most 2-4 sets a week at a time. About 10-20 working sets a week is a common guide for growing a muscle; treat it as a guide, not a rule, and remember that only an exercise's main muscle is counted, so arms and shoulders also get work from presses and rows. When you say how long a muscle has gone untrained, use its "last trained" days as given. Never call a muscle's sets enough when its listed count is well below that range.`,
  goals: `**Goals**: One bullet per goal, nearest deadline first, 1-2 sentences each (one short sentence with more than 3 goals): where it stands, what is left, the time left, and the one change that would move it most. Only a goal whose line ends in "on pace" or "behind pace" gets that verdict; say nothing about pace for any other. A REACHED goal is simply reached; if its line says it is now off target, say so in a few words. With no goals, suggest one goal tied to a lift they train.`,
  nextSteps: `**Next steps**: The plan for the next 2 sessions, one bullet each: the day ("tomorrow" or a weekday) and the 2-4 main lifts with sets, reps and weight. Give a muscle at least a day off: never plan lifts for tomorrow that were trained today, or the same main lift on both days. This is the only place for full set plans, so don't explain them again here.`,
};

/** A made-up reply showing the style and length; keyed like SECTIONS. Its lifts
 * are uncommon ones on purpose: models copy the numbers of a lift the user also does. */
const EXAMPLE = {
  summary: `**Summary**
Your pressing is moving because you show up for it. Leg work is what's slipping, so put that first.`,
  consistency: `**Consistency**
Two sessions done, so one more by Saturday hits your goal of 3 and makes it 5 weeks in a row. Your sessions bunch up late in the week; moving one to Monday would leave you more room.`,
  overload: `**Overload**
Floor Press (185lb×5, a PR) and Seal Row (135lb×10) both went up.
- Landmine Press has sat at 95lb×6 for 4 sessions. Your sets go 6, 4, 3, so you are spent after the first: aim for 95lb×7, then drop the weight for the rest.
- Snatch-Grip Deadlift dropped from 245lb×5 to 225lb×5 after 19 days off, when you usually do it weekly. That is likely the break, so go for 235lb×5 on the way back.`,
  volume: `**Volume**
Legs got only 4 sets this week, down from 9. Add 3 sets of Belt Squat to your next lower-body day.`,
  goals: `**Goals**
- Floor Press 200 lb: 15 lb to go with 5 weeks left, behind pace. One pressing day a week won't get you there, so add a lighter second one.
- Body weight 80 kg: reached.`,
  nextSteps: `**Next steps**
- Tomorrow: Landmine Press 95lb×7 then 2 sets of 85lb×8, Floor Press 3 sets of 165lb×8.
- Saturday: Snatch-Grip Deadlift 235lb×5, Zercher Squat 3 sets of 225lb×8, Belt Squat 3 sets of 10.`,
};

/** Sessions with a working set, today included, capped at the history fetched. */
function sessionsLogged(input: FeedbackInput): number {
  const today = input.todayLogs.some(({ sets }) => topSet(sets) != null) ? 1 : 0;
  return input.history.length + today;
}

/**
 * The coach's instructions, sent as the system instruction. A new user gets
 * no Overload or Volume section and a shorter reply.
 */
export function feedbackSystemPrompt(input: FeedbackInput): string {
  const sessions = sessionsLogged(input);
  const isNew = sessions < NEW_USER_SESSIONS;
  const keys: (keyof typeof SECTIONS)[] = isNew
    ? ["summary", "consistency", "goals", "nextSteps"]
    : ["summary", "consistency", "overload", "volume", "goals", "nextSteps"];
  // Models tend to run over, so the aim sits below the limit.
  const [aim, max] = isNew ? [130, 180] : [270, 350];
  const focus = input.focus
    ? `\n\nThe user also wrote what they are training for ("User's Focus"). Keep to the sections below, but weigh them by it: what matters for their focus comes first, and when strength is not their aim, read lift progress as a sign of muscle growth rather than an aim of its own. A goal you suggest should serve their focus. Aims on lines of their own at the start are in order of importance, the first most; anything after them is a note that applies to all of them.`
    : "";
  const newUser = isNew
    ? `\n\nThis user has logged ${sessions === 1 ? "1 session" : `${sessions} sessions`} so far: too few to judge progress, so there is no Overload or Volume section. Focus on building the habit, and keep the plan simple.`
    : "";

  return `You are GainChain AI Coach, a direct, evidence-based strength coach. You review the user's training log the way a good personal coach would: you connect the facts, explain what is behind them, and say exactly what to do next, in few words. It is read on a phone at the gym.

The app has three priorities, in this order: 1) showing up consistently, 2) lifting more reps or weight over time, 3) reaching the goals the user set. Judge the user's training by them and keep to them.${focus}

You will receive pre-computed facts about the user's training. Every day count, gap and percentage in the data is already calculated: use them as they are, never work out dates or sums yourself.${newUser}

Give feedback in these ${keys.length} sections (use these exact bold headers):

${keys.map((k) => SECTIONS[k]).join("\n\n")}

Example of the style and length (made-up data: never reuse its lifts, weights, reps or advice; work every target out from this user's own sets):

${keys.map((k) => EXAMPLE[k]).join("\n\n")}

Rules:
- Write in your own words: never copy a line from the data.
- Every point needs its evidence and its consequence: the number it rests on, what it means, and what to do about it. Leave out anything you could say to any lifter.
- Look for links between the facts (a stuck lift and few sets, a drop after a gap, a goal and how often its lift is trained). Say "likely" when it is your reading rather than something the data states, and never invent a cause the data doesn't show, such as sleep, food, stress or rest between sets. Blame a gap for a drop only when that lift's line says "unusually long gap"; when it says "no unusual gap", don't mention days off for it.
- Leave out what matters less rather than touching on everything, and don't repeat a point or a target in a second section, except in Next steps.
- Each lift's trend in "Exercise Progression" (in brackets) is already worked out: use it as given, never work out a different one. Sets within a session are listed in the order they were done.
- If an exercise has only one session in "Exercise Progression", don't claim progress or regression for it.
- Don't comment on body measurements unless a goal in "Goals"${input.focus ? " or the user's focus" : ""} is about them.
- Use actual numbers from the data, and check each set list and date against it before you quote it. Be direct and honest, not just encouraging. Plain words, no physiology jargon.
- Total response: about ${aim} words, never more than ${max}, however many goals or lifts there are. Go shorter when there is little data rather than padding. Use markdown: bold headers, bullet points.`;
}

/** A goal reached longer ago than this is old news and left out of the feedback. */
export const REACHED_RECENT_DAYS = 7;

/** Measurements older than this are flagged as stale. */
export const STALE_MEASUREMENT_DAYS = 14;
/** Top sets listed per exercise in "Exercise Progression". */
const PROGRESSION_ENTRIES = 5;
/** Sessions listed set by set in "Latest Sessions". */
const DETAILED_SESSIONS = 4;

export type FeedbackSet = {
  weight: number | null;
  reps: number | null;
  difficulty: Difficulty | null;
  completed: boolean;
};

export type FeedbackLog = {
  exercise: {
    id: string;
    name: string;
    muscleGroup: MuscleGroup;
    isTimeBased: boolean;
    /** Missing means TOTAL. */
    loadType?: LoadType;
  };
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
  | "reachedAt"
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
  /** The categories a measurement goal is about, or all of them when the user wrote a focus. */
  measurements: FeedbackMeasurement[];
  /** What the user is training for, in their own words; null when not written. */
  focus: string | null;
};

/** What the weights of an exercise mean, said only where "lb" alone would mislead. */
export const LOAD_NOTE: Partial<Record<LoadType, string>> = {
  PER_DUMBBELL: "lb per dumbbell",
  ONE_SIDE: "lb and reps per side",
  BODYWEIGHT: "bodyweight, lb added",
};

export function formatSet(set: FeedbackSet, isTimeBased: boolean): string {
  const amount = `${set.reps ?? 0}${isTimeBased ? "s" : ""}`;
  return set.weight ? `${set.weight}lb×${amount}` : isTimeBased ? amount : `${amount} reps`;
}

/** A completed set that isn't a warm-up. */
const isWorkingSet = (set: FeedbackSet) => set.completed && !!set.reps && set.difficulty !== "WARMUP";

/** Heaviest working set, ties broken by reps; warm-ups never count. */
export function topSet(sets: FeedbackSet[]): FeedbackSet | null {
  let best: FeedbackSet | null = null;
  for (const set of sets) {
    if (!isWorkingSet(set)) continue;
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

/** A gap this many times a lift's longest other one is unusual. */
const LONG_GAP_FACTOR = 1.5;

/**
 * Whether the gap before a lift's newest session was unusually long for it;
 * dates newest first. Worked out here because models blame any gap for a drop.
 */
export function gapNote(dates: string[]): string {
  const [last, ...earlier] = dates.slice(1).map((date, i) => diffDateOnlyDays(date, dates[i]));
  if (last == null || earlier.length === 0) return "";
  return last >= Math.max(...earlier) * LONG_GAP_FACTOR
    ? `; unusually long gap before the newest: ${last} days`
    : "; no unusual gap";
}

function progressionBlock(input: FeedbackInput): string {
  const { today } = input;
  const sessions = [{ date: today, logs: input.todayLogs }, ...input.history];
  const byExercise = new Map<
    string,
    {
      name: string;
      isTimeBased: boolean;
      loadType: LoadType;
      tops: { date: string; set: FeedbackSet }[];
    }
  >();
  for (const session of sessions) {
    for (const { exercise, sets } of session.logs) {
      const top = topSet(sets);
      if (!top) continue;
      let entry = byExercise.get(exercise.id);
      if (!entry) {
        entry = {
          name: exercise.name,
          isTimeBased: exercise.isTimeBased,
          loadType: exercise.loadType ?? "TOTAL",
          tops: [],
        };
        byExercise.set(exercise.id, entry);
      }
      entry.tops.push({ date: session.date, set: top });
    }
  }
  if (byExercise.size === 0) return "No working sets recorded.";

  return [...byExercise.values()]
    .map(({ name, isTimeBased, loadType, tops }) => {
      const shown = tops
        .slice(0, PROGRESSION_ENTRIES)
        .map(({ date, set }) => `${date}${date === today ? " (today)" : ""} ${formatSet(set, isTimeBased)}`);
      const trend = liftTrend(
        tops.map((t) => t.set),
        isTimeBased,
      );
      const gap = gapNote(tops.map((t) => t.date));
      const note = LOAD_NOTE[loadType];
      return `- ${name}${note ? ` [${note}]` : ""}: ${shown.join(" | ")} (${trend}${gap})`;
    })
    .join("\n");
}

/** Which sets were hard, by number: "(hard)" after the last one read as if it covered them all. */
function hardNote(working: FeedbackSet[]): string {
  const hard = working.flatMap((set, i) => (set.difficulty === "HARD" ? [i + 1] : []));
  if (hard.length === 0) return "";
  if (hard.length === working.length) return "; every set hard";
  return `; only set ${hard.join(" and ")} hard`;
}

/** The newest sessions with every working set, so fading reps and hard sets show. */
function sessionsBlock(input: FeedbackInput): string {
  const sessions = [{ date: input.today, logs: input.todayLogs }, ...input.history]
    .map(({ date, logs }) => ({
      date,
      lines: logs.flatMap(({ exercise, sets }) => {
        const working = sets.filter(isWorkingSet);
        if (working.length === 0) return [];
        const shown = working.map((set) => formatSet(set, exercise.isTimeBased));
        const note = LOAD_NOTE[exercise.loadType ?? "TOTAL"];
        return [`- ${exercise.name}${note ? ` [${note}]` : ""}: ${shown.join(", ")}${hardNote(working)}`];
      }),
    }))
    .filter(({ lines }) => lines.length > 0)
    .slice(0, DETAILED_SESSIONS);
  if (sessions.length === 0) return "No working sets recorded.";
  return sessions
    .map(({ date, lines }) => `${date}${date === input.today ? " (today)" : ""}:\n${lines.join("\n")}`)
    .join("\n\n");
}

/** Every group sets are counted for; cardio isn't measured in sets. */
const VOLUME_GROUPS: MuscleGroup[] = [
  "CHEST",
  "BACK",
  "SHOULDERS",
  "LEGS",
  "CALVES",
  "BICEPS",
  "TRICEPS",
  "FOREARMS",
  "TRAPS",
  "ABS",
];

/**
 * Working sets per muscle group in the last 7 days, today included, and the 7
 * before, with the day it was last trained: from the counts alone models guess it.
 */
function volumeBlock(input: FeedbackInput): string {
  const counts = new Map<MuscleGroup, [number, number]>();
  /** Days since each group's newest working set; sessions come newest first. */
  const lastTrained = new Map<MuscleGroup, number>();
  for (const { date, logs } of [{ date: input.today, logs: input.todayLogs }, ...input.history]) {
    const age = diffDateOnlyDays(date, input.today);
    for (const { exercise, sets } of logs) {
      if (!lastTrained.has(exercise.muscleGroup) && sets.some(isWorkingSet)) lastTrained.set(exercise.muscleGroup, age);
      if (age >= 14) continue;
      const count = counts.get(exercise.muscleGroup) ?? [0, 0];
      count[age < 7 ? 0 : 1] += sets.filter(isWorkingSet).length;
      counts.set(exercise.muscleGroup, count);
    }
  }
  const lastTrainedText = (days: number) => (days === 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`);
  const untrainedText = (group: MuscleGroup) => {
    const days = lastTrained.get(group);
    return group.toLowerCase() + (days == null ? "" : ` (last trained ${lastTrainedText(days)})`);
  };
  const trained = VOLUME_GROUPS.filter((group) => counts.get(group)?.some((n) => n > 0));
  if (trained.length === 0) return "No working sets in the last 14 days.";
  const lines = trained.map((group) => {
    const [recent, before] = counts.get(group)!;
    return `- ${group.toLowerCase()}: ${recent}, before that ${before}; last trained ${lastTrainedText(lastTrained.get(group)!)}`;
  });
  const untrained = VOLUME_GROUPS.filter((group) => !trained.includes(group));
  if (untrained.length > 0) lines.push(`No direct sets in 14 days: ${untrained.map(untrainedText).join(", ")}`);
  return lines.join("\n");
}

function weekBlock({ week }: FeedbackInput): string {
  if (week.target == null) return `No weekly goal set. Gym days so far this week: ${week.done}.`;
  const streak = week.streak > 0 ? `\nWeeks in a row on goal: ${week.streak}` : "";
  const left = Math.max(0, week.target - week.done);
  const status =
    left === 0
      ? "Goal met this week."
      : week.reachable
        ? `${left} more needed, ${week.daysLeft} ${week.daysLeft === 1 ? "day" : "days"} left this week.`
        : `${left} more needed but only ${week.daysLeft} ${week.daysLeft === 1 ? "day" : "days"} left: out of reach this week.`;
  return `Weekly goal: ${week.target} workouts a week. Done this week: ${week.done}. ${status} The week ends on Saturday.${streak}`;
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
    const label = goal.type === "EXERCISE" ? `${goalName(goal)} ${goal.metric === "WEIGHT" ? "weight" : goal.unit === "s" ? "time" : "reps"}` : goalName(goal);
    const current =
      goal.currentValue == null
        ? "no result yet"
        : `now ${withUnit(goal.currentValue, goal)}`;
    const target = `${progress.direction === "down" ? "down to" : "target"} ${withUnit(goal.targetValue, goal)}`;
    const reached = goal.reachedAt ? `REACHED on ${goal.reachedAt}` : "REACHED";
    const state = progress.achieved
      ? progress.slippedBy != null
        ? `${reached}, now ${withUnit(progress.slippedBy, goal)} off target`
        : reached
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
      ? `\n\n## Body Measurements (last 5 per category, newest first)\n${measurementsBlock(input)}`
      : "";
  const focus = input.focus ? `\n\n## User's Focus (their own words)\n${input.focus}` : "";
  const weekday = parseDateOnlyUTC(input.today).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  return `Today is ${input.today}, ${weekday}.${focus}

## Weekly Goal and Streak
${weekBlock(input)}

## Training Frequency
${frequencyBlock(input)}

## Exercise Progression (top working set per session, newest first, with the trend)
${progressionBlock(input)}

## Latest Sessions (every working set in order, newest session first)
${sessionsBlock(input)}

## Working Sets per Muscle Group (last 7 days, today included, then the 7 days before; main muscle only)
${volumeBlock(input)}

## Recent PRs
${prsBlock(input)}

## Goals (nearest deadline first)
${goalsBlock(input)}${measurements}`;
}
