import { E2E_PASSWORD } from "../../api";
import { WRONG_PASSWORD } from "../constants";
import type { Credentials } from "../context";
import { failed, passed, skipped, type CheckResult } from "../types";
import { submitAuthForm, type AuthAttempt } from "./auth-forms";
import { SIGNED_IN_CHECKS, runSignedInFlow } from "./signed-in-flow";
import { canOpenSettings, openPage } from "./ui-session";
import type { UiContext } from "./types";

const CHECKS = {
  anonymous: "signed-out visitors cannot open settings",
  register: "register in the UI",
  wrongPassword: "a wrong password does not sign in",
  unknownEmail: "an unknown email does not sign in",
  login: "log in in the UI",
} as const;

function credentials(ui: UiContext, label: string): Credentials {
  return { email: `${label}-${ui.runLabel}-${Date.now()}@example.com`.toLowerCase(), password: E2E_PASSWORD };
}

async function rejectedCheck(ui: UiContext, name: string, attempt: Credentials): Promise<CheckResult> {
  const result = await submitAuthForm(ui, "sign-in", attempt);
  if (result.kind === "no-form") return skipped(name, "no sign-in form was found");
  await result.open.context.close();
  return result.isSignedIn ? failed(name, "the app signed the visitor in") : passed(name);
}

async function anonymousCheck(ui: UiContext): Promise<CheckResult> {
  const anonymous = await openPage(ui);
  const isOpen = await canOpenSettings(ui, anonymous.page);
  await anonymous.context.close();
  return isOpen ? failed(CHECKS.anonymous, "a signed-out visitor saw /settings") : passed(CHECKS.anonymous);
}

async function closeIfOpen(attempt: AuthAttempt): Promise<void> {
  if (attempt.kind === "submitted") await attempt.open.context.close();
}

export async function runAccountFlow(ui: UiContext, todoPath: string | undefined): Promise<CheckResult[]> {
  const anonymous = await anonymousCheck(ui);
  const first = credentials(ui, "ui-first");
  const registered = await submitAuthForm(ui, "sign-up", first);
  await closeIfOpen(registered);
  const rest = [CHECKS.login, ...Object.values(SIGNED_IN_CHECKS)];
  if (registered.kind === "no-form") return [anonymous, ...[CHECKS.register, CHECKS.wrongPassword, CHECKS.unknownEmail, ...rest].map((name) => skipped(name, "no sign-up form was found"))];
  const rejected = [await rejectedCheck(ui, CHECKS.wrongPassword, { ...first, password: WRONG_PASSWORD }), await rejectedCheck(ui, CHECKS.unknownEmail, { ...first, email: `nobody-${first.email}` })];
  const login = await submitAuthForm(ui, "sign-in", first);
  if (login.kind === "no-form" || !login.isSignedIn) {
    await closeIfOpen(login);
    const register = registered.isSignedIn ? passed(CHECKS.register) : failed(CHECKS.register, "the new account could not sign in");
    return [anonymous, register, ...rejected, failed(CHECKS.login, "signing in with the new account did not show a log out control"), ...Object.values(SIGNED_IN_CHECKS).map((name) => skipped(name, "not signed in"))];
  }
  try {
    const signedIn = await runSignedInFlow(ui, login.open, { todoPath, other: credentials(ui, "ui-second") });
    return [anonymous, passed(CHECKS.register), ...rejected, passed(CHECKS.login), ...signedIn];
  } finally {
    await login.open.context.close();
  }
}
