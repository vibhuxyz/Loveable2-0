import type { BrowserContext, Cookie, Page } from "playwright-core";
import { gotoSettled, watchPage } from "../browser";
import { ADD_BUTTON, APPEAR_TIMEOUT_MS, SETTINGS_PATH } from "./constants";
import { todoInput, todoRow, visibleOrUndefined } from "./locate";
import type { UiContext } from "./types";

export interface OpenPage {
  readonly context: BrowserContext;
  readonly page: Page;
}

export async function openPage(ui: UiContext, cookies: readonly Cookie[] = []): Promise<OpenPage> {
  const context = await ui.browser.newContext();
  if (cookies.length > 0) await context.addCookies([...cookies]);
  const page = await context.newPage();
  page.on("dialog", (dialog) => dialog.accept());
  watchPage(page, ui.serverErrors);
  return { context, page };
}

export async function addTodo(page: Page, title: string): Promise<boolean> {
  const input = await visibleOrUndefined(todoInput(page));
  if (!input) return false;
  await input.fill(title);
  await input.press("Enter");
  if (await visibleOrUndefined(todoRow(page, title), APPEAR_TIMEOUT_MS / 2)) return true;
  const add = await visibleOrUndefined(page.getByRole("button", { name: ADD_BUTTON }), APPEAR_TIMEOUT_MS / 2);
  if (!add) return false;
  await add.click();
  return (await visibleOrUndefined(todoRow(page, title))) !== undefined;
}

export async function seesTodo(ui: UiContext, page: Page, input: { readonly path: string; readonly title: string }): Promise<boolean> {
  const navigation = await gotoSettled(page, `${ui.baseUrl}${input.path}`);
  return navigation.ok && (await todoRow(page, input.title).first().isVisible());
}

export async function canOpenSettings(ui: UiContext, page: Page): Promise<boolean> {
  const navigation = await gotoSettled(page, `${ui.baseUrl}${SETTINGS_PATH}`);
  const isOnSettings = new URL(page.url()).pathname === SETTINGS_PATH;
  const showsLoginForm = await page.locator('input[type="password"]').first().isVisible();
  return navigation.ok && isOnSettings && !showsLoginForm;
}
