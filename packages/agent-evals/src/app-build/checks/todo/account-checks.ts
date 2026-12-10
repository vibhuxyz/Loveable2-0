import { E2E_PASSWORD } from "../../api";
import { ME_PATH, SIGN_IN_PATH, SIGN_UP_PATH, WRONG_PASSWORD } from "../constants";
import type { Credentials } from "../context";
import type { HttpSession } from "../support";
import { expectStatus, failed, passed, skipped, type CheckResult } from "../types";
import { CREATED_STATUSES, UNAUTHORIZED_STATUSES } from "./constants";
import { isolationChecks } from "./isolation-checks";
import { MeEnvelope } from "./schemas";
import { createTodo, hasTodo, listTodos } from "./todo-client";
import type { SignedInAccount, TodoCheckContext } from "./types";

export interface AccountOutcome {
  readonly results: readonly CheckResult[];
  readonly account: SignedInAccount | undefined;
}

function credentialsFor(context: TodoCheckContext, label: string): Credentials {
  return { email: `${label}-${context.runLabel}-${Date.now()}@example.com`.toLowerCase(), password: E2E_PASSWORD };
}

export async function signedInEmail(session: HttpSession): Promise<string | null> {
  const parsed = MeEnvelope.safeParse((await session.request({ method: "GET", path: ME_PATH })).json);
  return parsed.success ? (parsed.data.user?.email ?? null) : null;
}

async function credentialChecks(context: TodoCheckContext, credentials: Credentials): Promise<CheckResult[]> {
  const wrong = await context.newSession().request({ method: "POST", path: SIGN_IN_PATH, json: { email: credentials.email, password: WRONG_PASSWORD } });
  const unknown = await context.newSession().request({ method: "POST", path: SIGN_IN_PATH, json: { email: `nobody-${credentials.email}`, password: credentials.password } });
  return [expectStatus("a wrong password is rejected", wrong.status, UNAUTHORIZED_STATUSES, wrong.text), expectStatus("an unknown email is rejected", unknown.status, UNAUTHORIZED_STATUSES, unknown.text)];
}

async function signUp(context: TodoCheckContext, label: string): Promise<{ check: CheckResult; session: HttpSession; credentials: Credentials }> {
  const credentials = credentialsFor(context, label);
  const session = context.newSession();
  const response = await session.request({ method: "POST", path: SIGN_UP_PATH, json: credentials });
  return { check: expectStatus(`${label} can register`, response.status, CREATED_STATUSES, response.text), session, credentials };
}

async function separationChecks(context: TodoCheckContext, owner: HttpSession, todoId: string): Promise<CheckResult[]> {
  const guest = context.newSession();
  const guestTodo = await createTodo(guest, `Guest chore ${context.runLabel}`);
  const name = "guest and account todos stay separate";
  if (!guestTodo.todo) return [skipped(name, "the guest could not create a todo")];
  const guestSeesUserTodo = hasTodo(await listTodos(guest), todoId);
  const userSeesGuestTodo = hasTodo(await listTodos(owner), guestTodo.todo.id);
  return [guestSeesUserTodo || userSeesGuestTodo ? failed(name, `guest sees account todo: ${guestSeesUserTodo}, account sees guest todo: ${userSeesGuestTodo}`) : passed(name)];
}

async function userIsolationChecks(context: TodoCheckContext, owner: HttpSession): Promise<CheckResult[]> {
  const created = await createTodo(owner, `Account chore ${context.runLabel}`);
  if (!created.todo) return [failed("a signed-in user can create a todo", `status ${created.response.status}: ${created.response.text.slice(0, 160)}`)];
  const other = await signUp(context, "second-user");
  if (other.check.status !== "passed") return [other.check, skipped("user isolation", "a second account could not register")];
  return [
    passed("a signed-in user can create a todo"),
    ...(await isolationChecks({ label: "user isolation", owner, other: other.session, todoId: created.todo.id })),
    ...(await separationChecks(context, owner, created.todo.id)),
  ];
}

export async function runAccountChecks(context: TodoCheckContext): Promise<AccountOutcome> {
  const first = await signUp(context, "first-user");
  if (first.check.status !== "passed") return { results: [first.check, skipped("sign in", "registration failed"), skipped("user isolation", "registration failed")], account: undefined };
  const session = context.newSession();
  const signIn = await session.request({ method: "POST", path: SIGN_IN_PATH, json: first.credentials });
  const isIdentified = (await signedInEmail(session)) === first.credentials.email;
  const results = [
    first.check,
    expectStatus("sign in", signIn.status, [200], signIn.text),
    isIdentified ? passed("the session identifies the signed-in user") : failed("the session identifies the signed-in user", "GET /api/auth/me did not return the user"),
    ...(await credentialChecks(context, first.credentials)),
    ...(await userIsolationChecks(context, session)),
  ];
  return { results, account: signIn.status === 200 ? { credentials: first.credentials, session } : undefined };
}
