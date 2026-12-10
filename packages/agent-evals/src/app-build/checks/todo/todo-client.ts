import type { HttpResponse, HttpSession } from "../support";
import { TODOS_PATH } from "./constants";
import { TodoEnvelope, TodoListEnvelope, type Todo } from "./schemas";

export interface CreatedTodo {
  readonly response: HttpResponse;
  readonly todo: Todo | undefined;
}

export async function createTodo(session: HttpSession, title: string): Promise<CreatedTodo> {
  const response = await session.request({ method: "POST", path: TODOS_PATH, json: { title } });
  const parsed = TodoEnvelope.safeParse(response.json);
  return { response, todo: parsed.success ? parsed.data.todo : undefined };
}

export async function listTodos(session: HttpSession): Promise<readonly Todo[] | undefined> {
  const response = await session.request({ method: "GET", path: TODOS_PATH });
  const parsed = TodoListEnvelope.safeParse(response.json);
  return response.status === 200 && parsed.success ? parsed.data.todos : undefined;
}

export function updateTodo(session: HttpSession, id: string, completed: boolean): Promise<HttpResponse> {
  return session.request({ method: "PATCH", path: `${TODOS_PATH}/${encodeURIComponent(id)}`, json: { completed } });
}

export function deleteTodo(session: HttpSession, id: string): Promise<HttpResponse> {
  return session.request({ method: "DELETE", path: `${TODOS_PATH}/${encodeURIComponent(id)}` });
}

export function hasTodo(todos: readonly Todo[] | undefined, id: string): boolean {
  return todos?.some((todo) => todo.id === id) ?? false;
}
