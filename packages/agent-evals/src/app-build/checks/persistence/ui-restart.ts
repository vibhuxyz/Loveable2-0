import type { Cookie } from "playwright-core";
import type { CheckContext } from "../context";
import { addTodo, openPage, seesTodo, type UiContext } from "../todo-ui";
import { gotoSettled } from "../browser";
import { failed, passed, skipped, type CheckResult } from "../types";
import { RESTART_CHECK, RESTART_TODO_TITLE } from "./constants";

export interface UiRestartProbe {
  readonly cookies: readonly Cookie[];
  readonly title: string;
  readonly todoPath: string;
}

export async function seedUiRestartProbe(ui: UiContext, todoPath: string | undefined): Promise<UiRestartProbe | undefined> {
  if (!todoPath) return undefined;
  const title = RESTART_TODO_TITLE(ui.runLabel);
  const open = await openPage(ui);
  try {
    const isAdded = (await gotoSettled(open.page, `${ui.baseUrl}${todoPath}`)).ok && (await addTodo(open.page, title));
    return isAdded ? { cookies: await open.context.cookies(), title, todoPath } : undefined;
  } finally {
    await open.context.close();
  }
}

export async function uiRestartCheck(context: CheckContext, ui: UiContext, probe: UiRestartProbe | undefined): Promise<CheckResult> {
  if (!probe) return skipped(RESTART_CHECK, "no todo could be added in the page before the restart");
  if (!context.restartApp) return skipped(RESTART_CHECK, "this run cannot restart the app");
  const restarted = await context.restartApp();
  if (!restarted.ok) return failed(RESTART_CHECK, restarted.reason);
  const after: UiContext = { ...ui, baseUrl: restarted.baseUrl };
  const open = await openPage(after, probe.cookies);
  try {
    const isKept = await seesTodo(after, open.page, { path: probe.todoPath, title: probe.title });
    return isKept ? passed(RESTART_CHECK) : failed(RESTART_CHECK, "the guest's todo was not shown after the app restarted");
  } finally {
    await open.context.close();
  }
}
