import { errors, type Locator, type Page } from "playwright-core";
import { ACCOUNT_MENU, APPEAR_TIMEOUT_MS, MENU_TIMEOUT_MS, SIGN_OUT_CONTROL, TODO_FIELD } from "./constants";

export async function visibleOrUndefined(locator: Locator, timeoutMs = APPEAR_TIMEOUT_MS): Promise<Locator | undefined> {
  const first = locator.first();
  try {
    await first.waitFor({ state: "visible", timeout: timeoutMs });
    return first;
  } catch (error) {
    if (error instanceof errors.TimeoutError) return undefined;
    throw error;
  }
}

export function todoInput(page: Page): Locator {
  return page.getByRole("textbox", { name: TODO_FIELD }).or(page.getByPlaceholder(TODO_FIELD));
}

export function todoRow(page: Page, title: string): Locator {
  return page.getByRole("listitem").filter({ hasText: title }).or(page.getByRole("row").filter({ hasText: title }));
}

export function signOutControl(page: Page): Locator {
  return page.getByRole("button", { name: SIGN_OUT_CONTROL }).or(page.getByRole("link", { name: SIGN_OUT_CONTROL }));
}

export async function findSignOut(page: Page): Promise<Locator | undefined> {
  const direct = await visibleOrUndefined(signOutControl(page));
  if (direct) return direct;
  const menu = await visibleOrUndefined(page.getByRole("button", { name: ACCOUNT_MENU }), MENU_TIMEOUT_MS);
  if (!menu) return undefined;
  await menu.click();
  return visibleOrUndefined(signOutControl(page), MENU_TIMEOUT_MS);
}

export async function disappears(locator: Locator, timeoutMs = APPEAR_TIMEOUT_MS): Promise<boolean> {
  try {
    await locator.first().waitFor({ state: "hidden", timeout: timeoutMs });
    return true;
  } catch (error) {
    if (error instanceof errors.TimeoutError) return false;
    throw error;
  }
}
