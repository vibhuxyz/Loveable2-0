import { PlanIdSchema } from "@repo/contracts";
import { z } from "zod";

export const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  credits: z.number(),
  plan: PlanIdSchema,
});
export type User = z.infer<typeof userSchema>;

export type SessionUser = Omit<User, "credits">;

export function toSessionUser(user: User): SessionUser {
  return { id: user.id, email: user.email, plan: user.plan };
}

export const authResponseSchema = z.object({
  token: z.string(),
  user: userSchema,
});
export type AuthResponse = z.infer<typeof authResponseSchema>;

export const credentialsFormSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters"),
});
export type CredentialsForm = z.infer<typeof credentialsFormSchema>;

export const emailStepSchema = credentialsFormSchema.pick({ email: true });
export type EmailStepForm = z.infer<typeof emailStepSchema>;

export const passwordStepSchema = credentialsFormSchema.pick({ password: true });
export type PasswordStepForm = z.infer<typeof passwordStepSchema>;

export const OAUTH_PROVIDERS = ["google", "github"] as const;
export const oauthProviderSchema = z.enum(OAUTH_PROVIDERS);
export type OAuthProvider = z.infer<typeof oauthProviderSchema>;

export const oauthProvidersSchema = z.object({ providers: z.array(oauthProviderSchema) });
