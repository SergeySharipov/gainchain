import { NextResponse } from "next/server";
import { z } from "zod";
import { VALIDATION } from "@/constants";
import { isDateOnly } from "@/lib/date";

type Parsed<T> = { data: T; error: null } | { data: null; error: NextResponse };

type ParseOptions = {
  /**
   * Off for forms that show the error as it is: their schemas write whole
   * sentences, which a "password: " in front would spoil.
   */
  nameField?: boolean;
};

/** A 400 naming the first thing wrong with the input, e.g. "reps: Too big". */
export function invalidInput(
  error: z.ZodError,
  { nameField = true }: ParseOptions = {},
): NextResponse {
  const issue = error.issues[0];
  const field = nameField ? issue.path.join(".") : "";
  return NextResponse.json(
    { error: field ? `${field}: ${issue.message}` : issue.message },
    { status: 400 },
  );
}

/**
 * Read a JSON body and check it against `schema`, so a route only ever sees
 * input it can store: anything else (not JSON, a wrong type, a value out of
 * range) is a 400 instead of a database error and a 500.
 */
export async function parseBody<S extends z.ZodType>(
  req: Request,
  schema: S,
  options?: ParseOptions,
): Promise<Parsed<z.output<S>>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return {
      data: null,
      error: NextResponse.json({ error: "Request body must be JSON" }, { status: 400 }),
    };
  }
  const result = schema.safeParse(body);
  return result.success
    ? { data: result.data, error: null }
    : { data: null, error: invalidInput(result.error, options) };
}

// Field schemas shared by several routes.

/** A record id sent by the client. */
export const recordId = z.string().min(1).max(100);

/** A calendar day, "YYYY-MM-DD". */
export const dateOnly = z.string().refine(isDateOnly, "Must be a YYYY-MM-DD date");

/**
 * Bounds for a logged set: well past anything real, low enough to reject
 * garbage. Reps hold seconds for timed exercises, hence the high ceiling. A set
 * has at least one: a lift that never went up isn't a set.
 */
export const SET_LIMITS = { MAX_WEIGHT: 10_000, MAX_REPS: 10_000 } as const;
export const setWeight = z.number().min(0).max(SET_LIMITS.MAX_WEIGHT);
export const setReps = z.number().int().min(1).max(SET_LIMITS.MAX_REPS);
export const difficulty = z.enum(["WARMUP", "NORMAL", "HARD"]);

/** A measurement category's key, as stored on its entries and goals. */
export const measurementKey = z.string().min(1).max(100);

/** Forms send the target as typed, so a numeric string counts. */
export const goalTarget = z.preprocess(
  (value) => (typeof value === "string" && value.trim() !== "" ? Number(value) : value),
  z.number().min(0).max(1_000_000),
);

/** An empty string, like null, means no deadline. */
export const goalDeadline = z.union([dateOnly, z.literal(""), z.null()]).optional();

export const pastDeadline = () =>
  NextResponse.json({ error: "deadline: can't be in the past" }, { status: 400 });

/** A body measurement reading, e.g. a weight in lb or a waist in cm. */
export const measurementValue = z.number().min(0).max(100_000);
export const measurementUnit = z.string().trim().min(1).max(20);

/** A category's own words; an unknown gain direction is ignored, not refused. */
export const categoryLabel = z.string().trim().min(1).max(50);
export const gainDirection = z.enum(["good", "bad", "neutral"]).optional().catch(undefined);

const PASSWORD_TOO_SHORT = `Password must be at least ${VALIDATION.PASSWORD_MIN_LENGTH} characters.`;

/** A password being chosen, with errors worded for the form. */
export const newPassword = z
  .string(PASSWORD_TOO_SHORT)
  .min(VALIDATION.PASSWORD_MIN_LENGTH, PASSWORD_TOO_SHORT)
  .max(
    VALIDATION.PASSWORD_MAX_LENGTH,
    `Password must be ${VALIDATION.PASSWORD_MAX_LENGTH} characters or fewer.`,
  );
