import { z } from "zod";

export const AUTH_METHODS = ["email"] as const;

const ROLE_PATTERN = /^[a-z][a-z0-9_-]{0,31}$/;
const LOCAL_PATH_PATTERN = /^\/(?!\/)[A-Za-z0-9\-._~/]*$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 64;
const MAX_SESSION_DAYS = 90;

export const AuthConfigSchema = z.strictObject({
  methods: z.array(z.enum(AUTH_METHODS)).min(1).max(AUTH_METHODS.length),
  passwordReset: z.boolean(),
  sessionDays: z.number().int().min(1).max(MAX_SESSION_DAYS),
  passwordMinLength: z.number().int().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH),
  defaultRole: z.string().regex(ROLE_PATTERN),
  afterSignInPath: z.string().max(200).regex(LOCAL_PATH_PATTERN),
});

export type AuthConfig = z.infer<typeof AuthConfigSchema>;
