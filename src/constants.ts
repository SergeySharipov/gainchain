export const ROUTES = {
  HOME: "/workout",
  SIGN_IN: "/sign-in",
  SIGN_UP: "/sign-up",
  FORGOT_PASSWORD: "/forgot-password",
  RESET_PASSWORD: "/reset-password",
  PROFILE: "/profile",
  MEASUREMENTS: "/measurements",
  GOALS: "/goals",
  ONBOARDING: "/onboarding",
  TERMS: "/terms",
  PRIVACY: "/privacy",
} as const;

export const AUTH_COOKIES = {
  SESSION_TOKEN: "authjs.session-token",
  SECURE_SESSION_TOKEN: "__Secure-authjs.session-token",
} as const;

/** The `code` sign-in fails with when there were too many wrong passwords. */
export const SIGN_IN_RATE_LIMITED = "rate_limited";

export const APP_COOKIES = {
  SELECTED_EXERCISE_LOG: "gym_selected_exercise_log",
  /** The 18+ and terms box was ticked; carries it through the trip to Google. */
  ACCEPTED_TERMS: "gym_accepted_terms",
} as const;

export const QUERY_CONFIG = {
  STALE_TIME: 60 * 1000, // 1 minute
  GC_TIME: 24 * 60 * 60 * 1000, // 24 hours (kept alive for IndexedDB persistence)
  PERSIST_MAX_AGE: 24 * 60 * 60 * 1000, // evict persisted cache after 24 hours
} as const;

export const VALIDATION = {
  /** Ages a date of birth may give; the terms require 18, and sign-up asks for it too. */
  AGE_MIN: 18,
  AGE_MAX: 120,
  HEIGHT_CM_MIN: 100,
  HEIGHT_CM_MAX: 250,
  NAME_MAX_LENGTH: 100,
  PASSWORD_MIN_LENGTH: 8,
  PASSWORD_MAX_LENGTH: 128,
  /** A short paragraph, kept small for the AI coach's prompt. */
  FOCUS_NOTE_MAX_LENGTH: 500,
  /** The note plus the picked aims, which are saved as lines above it. */
  FOCUS_MAX_LENGTH: 600,
  /** A question to the coach about a workout. */
  WORKOUT_QUESTION_MAX_LENGTH: 300,
} as const;

export const TIMINGS = {
  TIMER_INTERVAL_MS: 1000,
  THUMBNAIL_ROTATION_MS: 800,
  THUMBNAIL_FRAME_COUNT: 3,
  REDIRECT_DELAY_MS: 1500,
  PASSWORD_RESET_EXPIRES_MS: 60 * 60 * 1000, // 1 hour
} as const;

const HOUR_SECONDS = 60 * 60;

/** How many requests are allowed per window, and what to say past that. */
export const RATE_LIMITS = {
  /** Per user, across all AI features. */
  AI: { max: 20, windowSeconds: 24 * HOUR_SECONDS, message: "You've used your 20 AI requests for the day." },
  /** Everyone together, across all AI features: what a run of fake accounts could cost. */
  AI_TOTAL: { max: 200, windowSeconds: 24 * HOUR_SECONDS, message: "AI has reached its limit for the day." },
  /**
   * Wrong passwords for one email from one IP address. Not per email alone:
   * then anyone could lock someone else out by guessing at their account.
   */
  SIGN_IN: { max: 10, windowSeconds: HOUR_SECONDS / 4, message: "Too many sign-in attempts." },
  /** Wrong passwords from one IP address across all emails. */
  SIGN_IN_IP: { max: 50, windowSeconds: HOUR_SECONDS / 4, message: "Too many sign-in attempts." },
  /** Per IP address: high enough for people sharing a gym's Wi-Fi. */
  SIGN_UP: { max: 10, windowSeconds: HOUR_SECONDS, message: "Too many sign-ups from your network." },
  FORGOT_PASSWORD_IP: { max: 10, windowSeconds: HOUR_SECONDS, message: "Too many reset requests." },
  RESET_PASSWORD: { max: 10, windowSeconds: HOUR_SECONDS, message: "Too many attempts." },
  /** Per email address, so nobody's inbox can be flooded. */
  FORGOT_PASSWORD_EMAIL: { max: 3, windowSeconds: HOUR_SECONDS, message: "Too many reset requests." },
} as const;

export const ANALYTICS = {
  HISTORY_DEFAULT_LIMIT: 10,
  HISTORY_UI_LIMIT: 20,
  HISTORY_MAX_LIMIT: 100,
  /** Days listed when looking at one muscle part. */
  PART_HISTORY_DAYS: 20,
} as const;

/**
 * The models every AI feature tries, in order, through OpenRouter: the second,
 * from another maker, answers when the first can't.
 */
export const AI_MODELS = ["deepseek/deepseek-v4.1-flash-1214", "mistralai/mistral-5-flash"] as const;

export const OPENROUTER = {
  URL: "https://openrouter.ai/api/v1/chat/completions",
  /** Room for a model's thinking on top of the answer; without it the answer is cut off. */
  THINKING_TOKENS: 4000,
  /** Dollars per million tokens; the same model costs far more at some providers. */
  MAX_PRICE: { prompt: 0.3, completion: 1.2 },
} as const;

/**
 * How long to wait for an AI answer. A model that hangs would otherwise hold
 * the request until the platform ends it (`maxDuration`, 60 s on the AI
 * routes) and the next model would never get its turn, so TOTAL stays below
 * that with room to load the user's data and save the reply.
 */
export const AI_TIMEOUTS_MS = {
  TOTAL: 50_000,
  /** Leaves the backup model a little over half the total. */
  MODEL: 24_000,
  /** With less than this left, another model has no real chance to answer. */
  MIN_ATTEMPT: 3_000,
} as const;
