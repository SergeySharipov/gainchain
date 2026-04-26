export const ROUTES = {
  HOME: "/workout",
  SIGN_IN: "/sign-in",
  SIGN_UP: "/sign-up",
  FORGOT_PASSWORD: "/forgot-password",
  RESET_PASSWORD: "/reset-password",
  PROFILE: "/profile",
  GOALS: "/goals",
  ONBOARDING: "/onboarding",
} as const;

export const AUTH_COOKIES = {
  SESSION_TOKEN: "authjs.session-token",
  SECURE_SESSION_TOKEN: "__Secure-authjs.session-token",
} as const;

export const APP_COOKIES = {
  SELECTED_EXERCISE_LOG: "gym_selected_exercise_log",
} as const;

export const QUERY_CONFIG = {
  STALE_TIME: 60 * 1000,              // 1 minute
  GC_TIME: 24 * 60 * 60 * 1000,      // 24 hours (kept alive for IndexedDB persistence)
  PERSIST_MAX_AGE: 24 * 60 * 60 * 1000, // evict persisted cache after 24 hours
} as const;

export const STREAK = {
  WEEKLY_GOAL: 3,               // sessions per week needed for streak
  LOOKBACK_DAYS: 60,
  MAX_WEEKS: 8,
} as const;

export const VALIDATION = {
  AGE_MIN: 10,
  AGE_MAX: 100,
  WEIGHT_KG_MIN: 20,
  WEIGHT_KG_MAX: 300,
  HEIGHT_CM_MIN: 100,
  HEIGHT_CM_MAX: 250,
  PASSWORD_MIN_LENGTH: 8,
} as const;

export const TIMINGS = {
  TIMER_INTERVAL_MS: 1000,
  THUMBNAIL_ROTATION_MS: 800,
  THUMBNAIL_FRAME_COUNT: 3,
  COACH_AUTO_DISMISS_MS: 10_000,
  COACH_TYPEWRITER_MS: 20,
  REDIRECT_DELAY_MS: 1500,
  PASSWORD_RESET_EXPIRES_MS: 60 * 60 * 1000, // 1 hour
} as const;

export const ANALYTICS = {
  HISTORY_DEFAULT_LIMIT: 10,
  HISTORY_UI_LIMIT: 20,
} as const;

export const AI_COACH = {
  MODEL: "gemini-3.1-flash-lite-preview",
  MAX_OUTPUT_TOKENS: 1024,
} as const;
