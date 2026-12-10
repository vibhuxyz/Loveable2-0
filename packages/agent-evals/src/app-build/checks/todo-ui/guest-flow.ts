import type { Page } from "playwright-core";
import { gotoSettled } from "../browser";
import { failed, passed, skipped, type CheckResult } from "../types";
import { DELETE_BUTTON, MENU_TIMEOUT_MS, TODO_PATH_CANDIDATES } from "./constants";
import { disappears, todoInput, todoRow, visibleOrUndefined } from "./locate";
import { addTodo, openPage, seesTodo } from "./ui-session";
import type { UiContext } from "./types";

export interface GuestFlowOutcome {
  readonly results: readonly CheckResult[];
  readonly todoPath: string | undefined;
}

const CHECKS = {
  add: "guest can add a todo in the UI",
  reload: "a guest's todo is still there after a reload",
  isolation: "another guest does not see the todo",
  complete: "guest can complete a todo in the UI",
  remove: "guest can delete a todo in the UI",
} as const;

async function findTodoPath(ui: UiContext, page: Page): Promise<string | undefined> {
  for (const path of TODO_PATH_CANDIDATES) {
    const navigation = await gotoSettled(page, `${ui.baseUrl}${path}`);
    if (navigation.ok && (await visibleOrUndefined(todoInput(page), MENU_TIMEOUT_MS))) return path;
  }
  return undefined;
}

async function completeCheck(page: Page, title: string): Promise<CheckResult> {
  const box = await visibleOrUndefined(todoRow(page, title).getByRole("checkbox"), MENU_TIMEOUT_MS);
  if (!box) return skipped(CHECKS.complete, "the todo row has no checkbox");
  await box.click();
  const isChecked = await visibleOrUndefined(todoRow(page, title).getByRole("checkbox", { checked: true }));
  return isChecked ? passed(CHECKS.complete) : failed(CHECKS.complete, "the checkbox did not become checked");
}

async function removeCheck(page: Page, title: string): Promise<CheckResult> {
  const button = await visibleOrUndefined(todoRow(page, title).getByRole("button", { name: DELETE_BUTTON }), MENU_TIMEOUT_MS);
  if (!button) return skipped(CHECKS.remove, "the todo row has no delete button");
  await button.click();
  return (await disappears(todoRow(page, title))) ? passed(CHECKS.remove) : failed(CHECKS.remove, "the todo is still shown after deleting it");
}

async function otherGuestSees(ui: UiContext, path: string, title: string): Promise<boolean> {
  const other = await openPage(ui);
  try {
    return await seesTodo(ui, other.page, { path, title });
  } finally {
    await other.context.close();
  }
}

async function addedTodoChecks(ui: UiContext, page: Page, path: string): Promise<CheckResult[]> {
  const title = `Water plants ${ui.runLabel}`;
  if (!(await addTodo(page, title))) return [failed(CHECKS.add, "the todo did not appear after adding it"), ...[CHECKS.reload, CHECKS.isolation, CHECKS.complete, CHECKS.remove].map((name) => skipped(name, "no todo was added"))];
  const isPersisted = await seesTodo(ui, page, { path, title });
  const isLeaked = await otherGuestSees(ui, path, title);
  return [
    passed(CHECKS.add),
    isPersisted ? passed(CHECKS.reload) : failed(CHECKS.reload, "the todo was gone after a reload"),
    isLeaked ? failed(CHECKS.isolation, "a second browser without cookies saw the todo") : passed(CHECKS.isolation),
    await completeCheck(page, title),
    await removeCheck(page, title),
  ];
}

export async function runGuestFlow(ui: UiContext): Promise<GuestFlowOutcome> {
  const open = await openPage(ui);
  try {
    const todoPath = await findTodoPath(ui, open.page);
    if (!todoPath) return { results: Object.values(CHECKS).map((name) => skipped(name, `no todo input on ${TODO_PATH_CANDIDATES.join(" or ")}`)), todoPath };
    return { results: await addedTodoChecks(ui, open.page, todoPath), todoPath };
  } finally {
    await open.context.close();
  }
}
