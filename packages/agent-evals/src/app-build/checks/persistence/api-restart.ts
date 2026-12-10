import type { CheckContext } from "../context";
import { createHttpSession, type ServerErrorLog } from "../support";
import { createTodo, hasTodo, listTodos } from "../todo";
import { failed, passed, skipped, type CheckResult } from "../types";
import { RESTART_CHECK, RESTART_TODO_TITLE } from "./constants";

export interface ApiRestartProbe {
  readonly cookies: ReadonlyMap<string, string>;
  readonly todoId: string | undefined;
}

export async function seedApiRestartProbe(context: CheckContext, serverErrors: ServerErrorLog): Promise<ApiRestartProbe> {
  const guest = createHttpSession(context.baseUrl, { onResponse: serverErrors.record });
  const created = await createTodo(guest, RESTART_TODO_TITLE(context.runLabel));
  return { cookies: guest.cookies(), todoId: created.todo?.id };
}

export async function apiRestartCheck(context: CheckContext, probe: ApiRestartProbe, serverErrors: ServerErrorLog): Promise<CheckResult> {
  if (!probe.todoId) return skipped(RESTART_CHECK, "no todo could be created before the restart");
  if (!context.restartApp) return skipped(RESTART_CHECK, "this run cannot restart the app");
  const restarted = await context.restartApp();
  if (!restarted.ok) return failed(RESTART_CHECK, restarted.reason);
  const guest = createHttpSession(restarted.baseUrl, { cookies: probe.cookies, onResponse: serverErrors.record });
  return hasTodo(await listTodos(guest), probe.todoId) ? passed(RESTART_CHECK) : failed(RESTART_CHECK, "the guest's todo was gone after the app restarted");
}
