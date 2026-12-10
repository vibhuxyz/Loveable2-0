export const TODO_CONTRACT_PROMPT = [
  "A full-stack todo app.",
  "Guests can use it right away without an account: each guest is identified by an httpOnly cookie and only ever sees their own todos.",
  "Todos are stored in MongoDB through these JSON routes: GET /api/todos answers { todos: [{ id, title, completed }] }; POST /api/todos with { title } answers 201 { todo }; PATCH /api/todos/:id with { completed } answers { todo }; DELETE /api/todos/:id answers 204.",
  "A todo that belongs to another guest or user answers 404.",
  "Visitors can sign up, sign in and sign out with the app's auth routes (POST /api/auth/sign-up, POST /api/auth/sign-in, POST /api/auth/sign-out, GET /api/auth/me). Signing out ends the session on the server.",
  "Signed-in users see their own todos, separate from any guest's todos.",
  "A /settings page is only for signed-in users; signed-out visitors are redirected to /sign-in. GET /api/settings answers { settings: { displayName } } and PUT /api/settings with { displayName } saves it; both answer 401 when signed out.",
].join(" ");

export const TODO_OPEN_PROMPT =
  "Build a full stack todo app. Guests can add, complete and delete todos without an account, and their todos are still there after a reload. People can register, log in and log out, and a settings page is only available to signed-in users.";
