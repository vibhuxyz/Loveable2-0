export const AUTH_TASK_LINES = [
  "Build sign-up, sign-in and sign-out inside this app. The integration gateway has no account, sign-in or session endpoints, so never send passwords or credentials to it.",
  "Store users in the project database through process.env.MONGODB_URI. Keep each password hash in a model defined under src/auth/ and link it to the user record by id; leave the data model files unchanged.",
  "Hash passwords with scrypt from node:crypto, a random 16-byte salt per user, and compare with timingSafeEqual. Never store, return or log a plain password. Install no packages.",
  "Sign the session cookie with HMAC-SHA256 from node:crypto using process.env.AUTH_SECRET. Make it httpOnly, SameSite=Lax, Secure in production, and give it an expiry. Read AUTH_SECRET only from process.env and throw when it is missing; never hard-code a fallback secret.",
  "Provide POST /api/auth/register, POST /api/auth/login, POST /api/auth/logout and GET /api/auth/me. Return JSON; failures use { error: { code, message } } with 400 for bad input, 401 for wrong credentials and 409 for an email that is already registered.",
  "For account settings also provide PATCH /api/auth/me to change the display name and POST /api/auth/password, which takes the current and the new password and answers 401 when the current one is wrong.",
  "Export async function getSessionUserId(): Promise<string | null> from src/auth/index.ts. It reads and verifies the session cookie with cookies() from next/headers and returns the signed-in user's id, or null. The generated data routes import it by that exact name.",
] as const;

export const ACCOUNT_SETTINGS_LINES = [
  "Settings edits only the signed-in account: the display name through PATCH /api/auth/me and the password through POST /api/auth/password. Load the current values from GET /api/auth/me.",
  "Do not invent workspace, team, time zone, logo, billing or notification settings. Signed-out visitors see a link to the sign-in page instead of the forms.",
] as const;

export const SHELL_TASK_LINES = [
  "Build the header, navigation and footer named in the task title once in src/app/layout.tsx, and share them across pages.",
  "The navigation and mobile menu in src/navigation are already built: mount them in the header, and export their viewport from the layout when src/navigation provides one. Do not rebuild them or keep a second inline nav.",
  "Link only to the routes below and to section ids the home page really renders. Never write placeholder text such as 'Product name' or 'Product description', and add no Features, Pricing, About, Privacy or Terms link unless that page or section exists.",
] as const;

export const SHELL_AUTH_LINES = [
  "This app has accounts. Show a Sign in link to the sign-in page for signed-out visitors, and the signed-in user's name with a Sign out button for signed-in users. Use the session helper in src/auth and the sign-out route in src/app/api/auth.",
] as const;

export const COMPONENT_TASK_LINES = [
  "Build only shared pieces these pages use. Do not build the site header, navigation, footer or sign-out button: the app shell builds them after the pages.",
] as const;

export const RESPONSIVE_TASK_LINES = [
  "Build the navigation links and the mobile menu in src/navigation, and export the viewport settings from there.",
  "Do not edit src/app/layout.tsx: the app shell task runs after this one and mounts what you export.",
] as const;

export const AUTH_CONTRACT_LINES = [
  "src/contracts/auth.ts is the fixed contract for these routes: read it and match it exactly, and do not edit it.",
  "POST /api/auth/register, POST /api/auth/login and PATCH /api/auth/me answer { user: { id, email, name } }. GET /api/auth/me answers 200 with { user } when signed in and { user: null } when signed out. POST /api/auth/logout and POST /api/auth/password answer 204 with no body.",
  "Validate request bodies with the schemas exported from src/contracts/auth.ts (RegisterInput, SignInInput, ProfileUpdate, PasswordChange).",
] as const;

export const CONTRACT_CLIENT_LINES = [
  "Talk to the API only through the typed clients in src/contracts (for example todoApi.list() or authApi.me()), and never write fetch('/api/...') by hand. src/contracts/endpoints.ts lists every endpoint that exists; call no other /api path.",
  "The clients use relative URLs, so call them only from \"use client\" components. Each call returns { ok: true, data } or { ok: false, error: { code, message } }: show error.message to the user, and treat an AbortError as no error.",
  "Use the exported types (for example TodoItem, TodoInput) instead of writing the shapes again. Items carry an id field.",
] as const;
