import { HOME_PAGE, SETTINGS_PAGE, SIGN_IN_PAGE, SIGN_UP_PAGE } from "./fake-pages";

export interface FakeFlaws {
  readonly isLeaky?: boolean;
  readonly losesDataOnRestart?: boolean;
  readonly keepsSessions?: boolean;
  readonly failsSettings?: boolean;
}

interface Todo {
  id: string;
  title: string;
  completed: boolean;
  readonly owner: string;
}

export interface FakeState {
  readonly todos: Map<string, Todo>;
  readonly users: Map<string, string>;
  readonly sessions: Map<string, string>;
  readonly settings: Map<string, string>;
}

const PAGES: Readonly<Record<string, string>> = { "/": HOME_PAGE, "/sign-in": SIGN_IN_PAGE, "/sign-up": SIGN_UP_PAGE };

function cookie(request: Request, name: string): string | undefined {
  return new RegExp(`(?:^|; )${name}=([^;]*)`).exec(request.headers.get("cookie") ?? "")?.[1];
}

function json(body: unknown, status = 200, setCookie?: string): Response {
  return Response.json(body, { status, headers: setCookie ? { "set-cookie": setCookie } : {} });
}

function userOf(state: FakeState, request: Request): string | undefined {
  const token = cookie(request, "session");
  return token ? state.sessions.get(token) : undefined;
}

function startSession(state: FakeState, email: string, status: number): Response {
  const token = crypto.randomUUID();
  state.sessions.set(token, email);
  return json({ user: { email } }, status, `session=${token}; HttpOnly; Path=/; SameSite=Lax`);
}

async function auth(state: FakeState, request: Request, action: string, flaws: FakeFlaws): Promise<Response> {
  if (action === "me") return json({ user: userOf(state, request) ? { email: userOf(state, request) } : null });
  if (action === "sign-out") {
    const token = cookie(request, "session");
    if (token && !flaws.keepsSessions) state.sessions.delete(token);
    return json({ ok: true }, 200, "session=; Path=/; Max-Age=0");
  }
  const body = (await request.json()) as { email: string; password: string };
  if (action === "sign-up") {
    if (state.users.has(body.email)) return json({ error: "taken" }, 409);
    state.users.set(body.email, body.password);
    return startSession(state, body.email, 201);
  }
  return state.users.get(body.email) === body.password ? startSession(state, body.email, 200) : json({ error: "wrong" }, 401);
}

async function todos(state: FakeState, request: Request, id: string | undefined, flaws: FakeFlaws): Promise<Response> {
  const user = userOf(state, request);
  const guest = cookie(request, "guest") ?? crypto.randomUUID();
  const setGuest = cookie(request, "guest") ? undefined : `guest=${guest}; HttpOnly; Path=/; SameSite=Lax`;
  const owner = user ? `user:${user}` : `guest:${guest}`;
  const isMine = (todo: Todo) => flaws.isLeaky || todo.owner === owner;
  if (!id && request.method === "GET") return json({ todos: [...state.todos.values()].filter(isMine).map(({ owner: _owner, ...todo }) => todo) }, 200, setGuest);
  if (!id) {
    const todo = { id: crypto.randomUUID(), title: ((await request.json()) as { title: string }).title, completed: false, owner };
    state.todos.set(todo.id, todo);
    return json({ todo: { id: todo.id, title: todo.title, completed: todo.completed } }, 201, setGuest);
  }
  const todo = state.todos.get(id);
  if (!todo || !isMine(todo)) return json({ error: "not found" }, 404, setGuest);
  if (request.method === "DELETE") {
    state.todos.delete(id);
    return new Response(null, { status: 204 });
  }
  todo.completed = ((await request.json()) as { completed: boolean }).completed;
  return json({ todo: { id: todo.id, title: todo.title, completed: todo.completed } });
}

async function settings(state: FakeState, request: Request, flaws: FakeFlaws): Promise<Response> {
  const user = userOf(state, request);
  if (!user) return json({ error: "sign in" }, 401);
  if (flaws.failsSettings) return json({ error: "boom" }, 500);
  if (request.method === "PUT") state.settings.set(user, ((await request.json()) as { displayName: string }).displayName);
  return json({ settings: { displayName: state.settings.get(user) ?? null } });
}

export function newFakeState(): FakeState {
  return { todos: new Map(), users: new Map(), sessions: new Map(), settings: new Map() };
}

export function startFakeTodoApp(flaws: FakeFlaws = {}, state: FakeState = newFakeState()): { readonly baseUrl: string; readonly stop: () => Promise<void> } {
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      const authAction = /^\/api\/auth\/(sign-up|sign-in|sign-out|me)$/.exec(pathname)?.[1];
      if (authAction) return auth(state, request, authAction, flaws);
      const todoMatch = /^\/api\/todos(?:\/([^/]+))?$/.exec(pathname);
      if (todoMatch) return todos(state, request, todoMatch[1], flaws);
      if (pathname === "/api/settings") return settings(state, request, flaws);
      if (pathname === "/settings") return userOf(state, request) ? new Response(SETTINGS_PAGE, { headers: { "content-type": "text/html" } }) : new Response(null, { status: 307, headers: { location: "/sign-in" } });
      const page = PAGES[pathname];
      return page ? new Response(page, { headers: { "content-type": "text/html" } }) : new Response("not found", { status: 404 });
    },
  });
  return { baseUrl: `http://127.0.0.1:${server.port}`, stop: () => server.stop(true) };
}
