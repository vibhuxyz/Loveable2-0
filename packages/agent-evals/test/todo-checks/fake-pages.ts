const LAYOUT = (title: string, body: string, script: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title></head><body>${body}<script>${script}</script></body></html>`;

const HOME_SCRIPT = `
const list = document.querySelector("ul");
const header = document.querySelector("header");
async function refresh() {
  const me = await (await fetch("/api/auth/me")).json();
  header.innerHTML = me.user ? '<button id="out">Sign out</button>' : '<a href="/sign-in">Sign in</a> <a href="/sign-up">Sign up</a>';
  const out = document.getElementById("out");
  if (out) out.onclick = async () => { await fetch("/api/auth/sign-out", { method: "POST" }); location.href = "/"; };
  const { todos } = await (await fetch("/api/todos")).json();
  list.innerHTML = "";
  for (const todo of todos) {
    const item = document.createElement("li");
    item.innerHTML = '<input type="checkbox" aria-label="Done"' + (todo.completed ? " checked" : "") + '><span></span><button>Delete</button>';
    item.querySelector("span").textContent = todo.title;
    item.querySelector("input").onchange = async (event) => { await fetch("/api/todos/" + todo.id, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ completed: event.target.checked }) }); refresh(); };
    item.querySelector("button").onclick = async () => { await fetch("/api/todos/" + todo.id, { method: "DELETE" }); refresh(); };
    list.append(item);
  }
}
document.querySelector("input").onkeydown = async (event) => {
  if (event.key !== "Enter") return;
  await fetch("/api/todos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: event.target.value }) });
  event.target.value = "";
  refresh();
};
refresh();`;

const FORM_SCRIPT = (path: string) => `
document.querySelector("form").onsubmit = async (event) => {
  event.preventDefault();
  const body = { email: document.getElementById("email").value, password: document.getElementById("password").value };
  const response = await fetch("${path}", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (response.ok) location.href = "/";
  else document.querySelector("p").textContent = "Wrong email or password";
};`;

function authForm(title: string, action: string, path: string): string {
  return LAYOUT(
    title,
    `<h1>${title}</h1><form><label for="email">Email</label><input id="email" type="email"><label for="password">Password</label><input id="password" type="password"><button type="submit">${action}</button></form><p role="alert"></p>`,
    FORM_SCRIPT(path),
  );
}

export const HOME_PAGE = LAYOUT("Todos", '<header></header><h1>Todos</h1><input placeholder="What needs to be done?"><ul></ul>', HOME_SCRIPT);
export const SIGN_IN_PAGE = authForm("Sign in", "Sign in", "/api/auth/sign-in");
export const SIGN_UP_PAGE = authForm("Sign up", "Sign up", "/api/auth/sign-up");
export const SETTINGS_PAGE = LAYOUT("Settings", "<h1>Settings</h1>", "");
