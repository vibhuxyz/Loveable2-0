export const SESSION_COOKIE_NAME = "session";
export const BCRYPT_COST = 12;
export const TOKEN_BYTES = 32;
export const MAX_PASSWORD_BYTES = 72;
export const MAX_EMAIL_CHARS = 254;
export const MAX_BODY_BYTES = 16 * 1024;
export const MAX_REPORTED_ISSUES = 10;
export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
export const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const SECONDS_PER_DAY = 24 * 60 * 60;

export const RATE_LIMITS = {
  signIn: { limit: 5, windowMs: 15 * 60 * 1000 },
  signUp: { limit: 10, windowMs: 60 * 60 * 1000 },
  passwordReset: { limit: 5, windowMs: 60 * 60 * 1000 },
} as const;
