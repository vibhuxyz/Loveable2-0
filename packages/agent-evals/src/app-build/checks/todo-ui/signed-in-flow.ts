import type { Page } from "playwright-core";
import { gotoSettled } from "../browser";
import type { Credentials } from "../context";
import { failed, passed, skipped, type CheckResult } from "../types";
import { submitAuthForm } from "./auth-forms";
import { disappears, findSignOut, signOutControl } from "./locate";
import { addTodo, canOpenSettings, openPage, seesTodo, type OpenPage } from "./ui-session";
import type { UiContext } from "./types";

export const SIGNED_IN_CHECKS = {
  settings: "a signed-in user can open settings",
  otherAccount: "another account does not see the todo",
  guest: "a guest does not see an account's todo",
  signOut: "log out in the UI",
  invalidated: "logging out ends the session on the server",
} as const;

async function guestSees(ui: UiContext, path: string, title: string): Promise<boolean> {
  const guest = await openPage(ui);
  try {
    return await seesTodo(ui, guest.page, { path, title });
  } finally {
    await guest.context.close();
  }
}

async function otherAccountCheck(ui: UiContext, path: string, title: string, other: Credentials): Promise<CheckResult> {
  const attempt = await submitAuthForm(ui, "sign-up", other);
  if (attempt.kind === "no-form" || !attempt.isSignedIn) {
    if (attempt.kind === "submitted") await attempt.open.context.close();
    return skipped(SIGNED_IN_CHECKS.otherAccount, "a second account could not register");
  }
  try {
    return (await seesTodo(ui, attempt.open.page, { path, title })) ? failed(SIGNED_IN_CHECKS.otherAccount, "the second account saw the first account's todo") : passed(SIGNED_IN_CHECKS.otherAccount);
  } finally {
    await attempt.open.context.close();
  }
}

async function isolationChecks(ui: UiContext, page: Page, input: { readonly todoPath: string | undefined; readonly other: Credentials }): Promise<CheckResult[]> {
  const title = `Account plants ${ui.runLabel}`;
  const added = input.todoPath !== undefined && (await gotoSettled(page, `${ui.baseUrl}${input.todoPath}`)).ok && (await addTodo(page, title));
  if (!input.todoPath || !added) return [skipped(SIGNED_IN_CHECKS.otherAccount, "the account could not add a todo"), skipped(SIGNED_IN_CHECKS.guest, "the account could not add a todo")];
  const otherAccount = await otherAccountCheck(ui, input.todoPath, title, input.other);
  const isLeaked = await guestSees(ui, input.todoPath, title);
  return [otherAccount, isLeaked ? failed(SIGNED_IN_CHECKS.guest, "a guest saw the account's todo") : passed(SIGNED_IN_CHECKS.guest)];
}

async function signOutChecks(ui: UiContext, open: OpenPage): Promise<CheckResult[]> {
  const cookies = await open.context.cookies();
  await gotoSettled(open.page, `${ui.baseUrl}/`);
  const control = await findSignOut(open.page);
  if (!control) return [skipped(SIGNED_IN_CHECKS.signOut, "no log out control was found"), skipped(SIGNED_IN_CHECKS.invalidated, "could not log out")];
  await control.click();
  await disappears(signOutControl(open.page));
  const isSignedOut = !(await canOpenSettings(ui, open.page));
  const replay = await openPage(ui, cookies);
  const isInvalidated = !(await canOpenSettings(ui, replay.page));
  await replay.context.close();
  return [
    isSignedOut ? passed(SIGNED_IN_CHECKS.signOut) : failed(SIGNED_IN_CHECKS.signOut, "settings still open after logging out"),
    isInvalidated ? passed(SIGNED_IN_CHECKS.invalidated) : failed(SIGNED_IN_CHECKS.invalidated, "the cookies from before logging out still open settings"),
  ];
}

export async function runSignedInFlow(ui: UiContext, open: OpenPage, input: { readonly todoPath: string | undefined; readonly other: Credentials }): Promise<CheckResult[]> {
  const canSee = await canOpenSettings(ui, open.page);
  return [
    canSee ? passed(SIGNED_IN_CHECKS.settings) : failed(SIGNED_IN_CHECKS.settings, "a signed-in user was kept away from /settings"),
    ...(await isolationChecks(ui, open.page, input)),
    ...(await signOutChecks(ui, open)),
  ];
}
