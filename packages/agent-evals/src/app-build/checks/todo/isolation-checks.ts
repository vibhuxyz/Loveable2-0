import type { HttpSession } from "../support";
import { expectStatus, failed, passed, type CheckResult } from "../types";
import { NOT_YOURS_STATUSES } from "./constants";
import { deleteTodo, hasTodo, listTodos, updateTodo } from "./todo-client";

export interface IsolationInput {
  readonly label: string;
  readonly owner: HttpSession;
  readonly other: HttpSession;
  readonly todoId: string;
}

export async function isolationChecks(input: IsolationInput): Promise<CheckResult[]> {
  const { label, owner, other, todoId } = input;
  const otherList = await listTodos(other);
  const listed = otherList === undefined
    ? failed(`${label}: the other party can list their own todos`, "GET /api/todos did not answer { todos }")
    : hasTodo(otherList, todoId) ? failed(`${label}: todos are not listed to others`, `todo ${todoId} was listed`) : passed(`${label}: todos are not listed to others`);
  const patch = await updateTodo(other, todoId, true);
  const remove = await deleteTodo(other, todoId);
  const ownerStillHasIt = hasTodo(await listTodos(owner), todoId);
  return [
    listed,
    expectStatus(`${label}: another party cannot update the todo`, patch.status, NOT_YOURS_STATUSES, patch.text),
    expectStatus(`${label}: another party cannot delete the todo`, remove.status, NOT_YOURS_STATUSES, remove.text),
    ownerStillHasIt ? passed(`${label}: the owner still has the todo`) : failed(`${label}: the owner still has the todo`, "the todo disappeared after another party tried to delete it"),
  ];
}
