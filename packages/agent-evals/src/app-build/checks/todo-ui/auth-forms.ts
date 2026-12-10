import type { Page } from "playwright-core";
import { gotoSettled } from "../browser";
import type { Credentials } from "../context";
import { EMAIL_FIELD, MAX_PASSWORD_FIELDS, MENU_TIMEOUT_MS, NAME_FIELD, SIGN_IN_CONTROL, SIGN_IN_PATHS, SIGN_UP_CONTROL, SIGN_UP_PATHS, UI_DISPLAY_NAME } from "./constants";
import { findSignOut, visibleOrUndefined } from "./locate";
import { openPage, type OpenPage } from "./ui-session";
import type { UiContext } from "./types";

export type AuthKind = "sign-up" | "sign-in";
export type AuthAttempt = { readonly kind: "no-form" } | { readonly kind: "submitted"; readonly isSignedIn: boolean; readonly open: OpenPage };

const FORMS = {
  "sign-up": { control: SIGN_UP_CONTROL, paths: SIGN_UP_PATHS },
  "sign-in": { control: SIGN_IN_CONTROL, paths: SIGN_IN_PATHS },
} as const;

const passwordFields = (page: Page) => page.locator('input[type="password"]');

async function reachForm(ui: UiContext, page: Page, kind: AuthKind): Promise<boolean> {
  const { control, paths } = FORMS[kind];
  await gotoSettled(page, `${ui.baseUrl}/`);
  const link = await visibleOrUndefined(page.getByRole("link", { name: control }).or(page.getByRole("button", { name: control })), MENU_TIMEOUT_MS);
  if (link) await link.click();
  if (link && (await visibleOrUndefined(passwordFields(page)))) return true;
  for (const path of paths) {
    const navigation = await gotoSettled(page, `${ui.baseUrl}${path}`);
    if (navigation.ok && (await visibleOrUndefined(passwordFields(page), MENU_TIMEOUT_MS))) return true;
  }
  return false;
}

async function fillForm(page: Page, credentials: Credentials): Promise<void> {
  const name = await visibleOrUndefined(page.getByLabel(NAME_FIELD), MENU_TIMEOUT_MS);
  if (name) await name.fill(UI_DISPLAY_NAME);
  await page.getByLabel(EMAIL_FIELD).or(page.locator('input[type="email"]')).first().fill(credentials.email);
  const count = Math.min(await passwordFields(page).count(), MAX_PASSWORD_FIELDS);
  for (let index = 0; index < count; index += 1) await passwordFields(page).nth(index).fill(credentials.password);
}

async function submit(page: Page, kind: AuthKind): Promise<void> {
  const button = await visibleOrUndefined(page.getByRole("button", { name: FORMS[kind].control }), MENU_TIMEOUT_MS);
  if (button) return button.click();
  return passwordFields(page).last().press("Enter");
}

export async function submitAuthForm(ui: UiContext, kind: AuthKind, credentials: Credentials): Promise<AuthAttempt> {
  const open = await openPage(ui);
  if (!(await reachForm(ui, open.page, kind))) {
    await open.context.close();
    return { kind: "no-form" };
  }
  await fillForm(open.page, credentials);
  await submit(open.page, kind);
  return { kind: "submitted", isSignedIn: (await findSignOut(open.page)) !== undefined, open };
}
