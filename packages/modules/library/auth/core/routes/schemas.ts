import { z } from "zod";
import { MAX_EMAIL_CHARS, MAX_PASSWORD_BYTES } from "../constants";
import { authConfig } from "../settings";

const EmailSchema = z.string().trim().toLowerCase().pipe(z.email().max(MAX_EMAIL_CHARS));

const NewPasswordSchema = z
  .string()
  .min(authConfig.passwordMinLength, `Use at least ${authConfig.passwordMinLength} characters`)
  .refine((password) => Buffer.byteLength(password, "utf8") <= MAX_PASSWORD_BYTES, `Use at most ${MAX_PASSWORD_BYTES} bytes`);

export const SignUpInputSchema = z.strictObject({ email: EmailSchema, password: NewPasswordSchema });
export const SignInInputSchema = z.strictObject({ email: EmailSchema, password: z.string().min(1).max(MAX_PASSWORD_BYTES * 2) });
export const ForgotPasswordInputSchema = z.strictObject({ email: EmailSchema });
export const ResetPasswordInputSchema = z.strictObject({ token: z.string().min(16).max(128), password: NewPasswordSchema });
