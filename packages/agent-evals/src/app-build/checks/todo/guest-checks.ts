import type { HttpSession } from "../support";
import { expectStatus, failed, passed, skipped, type CheckResult } from "../types";
import { CREATED_STATUSES, DELETED_STATUSES } from "./constants";
import { isolationChecks } from "./isolation-checks";
import { createTodo, deleteTodo, hasTodo, listTodos, updateTodo } from "./todo-client";
import type { TodoCheckContext } from "./types";

const DEPENDENT_CHECKS = ["guest list shows the todo", "the same guest sees the todo from a new connection", "guest can complete a todo", "guest isolation", "guest can delete a todo"] as const;

async function toggleCheck(guest: HttpSession, id: string): Promise<CheckResult> {
  const name = "guest can complete a todo";
  const response = await updateTodo(guest, id, true);
  if (response.status !== 200) return expectStatus(name, response.status, [200], response.text);
  const todo = (await listTodos(guest))?.find((item) => item.id === id);
  return todo?.completed === true ? passed(name) : failed(name, "the list does not show the todo as completed");
}

async function deleteCheck(guest: HttpSession, id: string): Promise<CheckResult[]> {
  const response = await deleteTodo(guest, id);
  const isGone = !hasTodo(await listTodos(guest), id);
  return [
    expectStatus("guest can delete a todo", response.status, DELETED_STATUSES, response.text),
    isGone ? passed("a deleted todo leaves the list") : failed("a deleted todo leaves the list", `todo ${id} is still listed`),
  ];
}

export async function runGuestChecks(context: TodoCheckContext): Promise<CheckResult[]> {
  const guest = context.newSession();
  const created = await createTodo(guest, `Buy milk ${context.runLabel}`);
  const createCheck = expectStatus("guest can create a todo", created.response.status, CREATED_STATUSES, created.response.text);
  const id = created.todo?.id;
  if (!id) return [createCheck.status === "passed" ? failed("guest can create a todo", "the answer was not { todo: { id, title, completed } }") : createCheck, ...DEPENDENT_CHECKS.map((name) => skipped(name, "no todo was created"))];
  const listed = hasTodo(await listTodos(guest), id);
  const reconnected = hasTodo(await listTodos(context.newSession(guest.cookies())), id);
  return [
    createCheck,
    listed ? passed("guest list shows the todo") : failed("guest list shows the todo", `todo ${id} is missing from GET /api/todos`),
    reconnected ? passed("the same guest sees the todo from a new connection") : failed("the same guest sees the todo from a new connection", "a new connection with the guest cookie did not list it"),
    await toggleCheck(guest, id),
    ...(await isolationChecks({ label: "guest isolation", owner: guest, other: context.newSession(), todoId: id })),
    ...(await deleteCheck(guest, id)),
  ];
}
