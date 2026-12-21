import type { LoadType } from "@prisma/client";

const ONE_SIDE = [
  /\bone[- ]arm\b/i,
  /\bsingle[- ]leg\b/i,
  /\bconcentration\b/i,
  /\bbulgarian split squat\b/i,
  /\bglute kickback\b/i,
  /\bside bends\b/i,
];

const PER_DUMBBELL = [
  /\bdumbbell\b/i,
  // Curls and raises done with a dumbbell in each hand, without saying so.
  /^(incline |cross-body )?hammer curl$/i,
  /^spider curl$/i,
  /^zottman curl$/i,
  /^goblet squat$/i,
  /^farmer's walk$/i,
  /^(walking|reverse) lunges?$/i,
  /^prone y raise$/i,
];

const BODYWEIGHT = [
  /\bpush up\b/i,
  /^(pull|chin) up$/i,
  /\bdips$/i,
  /^hyperextension$/i,
  /^(reverse )?crunch$/i,
  /\b(leg|knee) raise$/i,
  /\bsit-up$/i,
  /^(jump squats|burpee|mountain climber|box jump|nordic hamstring curl|glute bridge|side-lying adductor|ab wheel rollout|dead bug|bird dog|bicycle|wall sit|plank|side plank|hollow hold)$/i,
];

/**
 * What the weight of a set means, guessed from the exercise's name: one-limb
 * work first, since "One Arm Dumbbell Row" is also a dumbbell exercise.
 */
export function inferLoadType(name: string): LoadType {
  if (ONE_SIDE.some((re) => re.test(name))) return "ONE_SIDE";
  if (PER_DUMBBELL.some((re) => re.test(name))) return "PER_DUMBBELL";
  if (BODYWEIGHT.some((re) => re.test(name))) return "BODYWEIGHT";
  return "TOTAL";
}

/** Shown under "LB" so it's clear which number to enter. */
export const WEIGHT_CAPTION: Record<LoadType, string> = {
  TOTAL: "total",
  PER_DUMBBELL: "one dumbbell",
  ONE_SIDE: "one side",
  BODYWEIGHT: "added",
};

/** Shown under "REP"; null where plain reps need no explaining. */
export const REPS_CAPTION: Record<LoadType, string | null> = {
  TOTAL: null,
  PER_DUMBBELL: null,
  ONE_SIDE: "per side",
  BODYWEIGHT: null,
};

/** Both arms together or one after the other, a set logs the same. */
export const ALTERNATING_HINT = "Alternating arms? Count one arm's reps.";

/** Only a bar, sled or machine has an empty weight to add to the plates. */
export const allowsStartingWeight = (loadType: LoadType) => loadType === "TOTAL";
