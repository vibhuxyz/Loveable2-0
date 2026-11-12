import type { ModuleDefinition } from "../../src/definition";
import { AuthConfigSchema } from "./core/schema";

export const authDefinition: ModuleDefinition = {
  manifest: {
    id: "auth",
    version: "1.2.0",
    title: "Authentication",
    requires: [],
    provides: {
      models: ["User", "Session", "PasswordReset", "RateLimit"],
      routes: [
        "/api/auth/sign-up",
        "/api/auth/sign-in",
        "/api/auth/sign-out",
        "/api/auth/me",
        "/api/auth/forgot-password",
        "/api/auth/reset-password",
        "/sign-in",
        "/sign-up",
        "/forgot-password",
        "/reset-password",
      ],
      components: ["SignInForm", "SignUpForm", "ForgotPasswordForm", "ResetPasswordForm"],
      envVars: [],
      tests: ["auth.flow.test.ts"],
    },
    hooks: ["onUserSignedUp", "onPasswordResetRequested"],
  },
  settingsSchema: AuthConfigSchema,
  hooksTypeName: "AuthHooks",
  dependencies: { bcryptjs: "^3.0.3" },
};
