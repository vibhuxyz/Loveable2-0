import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import mongoose from "mongoose";
import { useTestDatabase } from "../../test-support/db";
import { hooks } from "../extend";
import { ORIGIN, cookieFrom, freshIp, jsonRequest } from "./helpers";

const database = useTestDatabase("auth");

const { POST: signUp } = await import("../core/routes/sign-up");
const { POST: signIn } = await import("../core/routes/sign-in");
const { POST: signOut } = await import("../core/routes/sign-out");
const { GET: me } = await import("../core/routes/me");
const { POST: forgotPassword } = await import("../core/routes/forgot-password");
const { POST: resetPassword } = await import("../core/routes/reset-password");
const { ensureUser } = await import("../core/services");
const { UserModel, SessionModel } = await import("../core/db");

const PASSWORD = "correct horse battery";

beforeAll(database.setup, 60_000);
afterAll(database.teardown);

async function register(email: string): Promise<Response> {
  return signUp(jsonRequest("/api/auth/sign-up", "POST", { body: { email, password: PASSWORD } }), undefined);
}

describe("sign up and session", () => {
  test("creates a customer, sets an HttpOnly SameSite cookie, and the cookie identifies the user", async () => {
    const response = await register("Ada@Example.com");
    expect(response.status).toBe(201);
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    const body = (await response.json()) as { user: { email: string; role: string } };
    expect(body.user).toMatchObject({ email: "ada@example.com", role: "customer" });
    const current = await me(jsonRequest("/api/auth/me", "GET", { cookie: cookieFrom(response) }), undefined);
    expect(((await current.json()) as { user: { email: string } | null }).user?.email).toBe("ada@example.com");
    const anonymous = await me(jsonRequest("/api/auth/me", "GET"), undefined);
    expect(((await anonymous.json()) as { user: unknown }).user).toBeNull();
  }, 30_000);

  test("stores a bcrypt hash, never the password", async () => {
    await register("hash@example.com");
    const stored = await UserModel.findOne({ email: "hash@example.com" }).lean();
    expect(stored?.passwordHash.startsWith("$2")).toBe(true);
    expect(stored?.passwordHash).not.toContain(PASSWORD);
  }, 30_000);

  test("rejects a duplicate email, a short password and an over-long password", async () => {
    await register("dup@example.com");
    expect((await register("dup@example.com")).status).toBe(409);
    const short = await signUp(jsonRequest("/api/auth/sign-up", "POST", { body: { email: "s@example.com", password: "short" } }), undefined);
    expect(short.status).toBe(400);
    const long = await signUp(jsonRequest("/api/auth/sign-up", "POST", { body: { email: "l@example.com", password: "x".repeat(73) } }), undefined);
    expect(long.status).toBe(400);
    const shape = (await long.json()) as { error: { code: string; requestId: string } };
    expect(shape.error.code).toBe("INVALID_INPUT");
    expect(shape.error.requestId.length).toBeGreaterThan(8);
  }, 60_000);

  test("refuses requests that do not come from this site", async () => {
    const foreign = await signUp(jsonRequest("/api/auth/sign-up", "POST", { origin: "https://evil.example", body: { email: "x@example.com", password: PASSWORD } }), undefined);
    const missing = await signUp(jsonRequest("/api/auth/sign-up", "POST", { origin: null, body: { email: "y@example.com", password: PASSWORD } }), undefined);
    expect([foreign.status, missing.status]).toEqual([403, 403]);
    expect(await UserModel.countDocuments({ email: { $in: ["x@example.com", "y@example.com"] } })).toBe(0);
  });
});

describe("sign in and out", () => {
  test("accepts the right password and gives the same answer for a wrong password and an unknown email", async () => {
    await register("in@example.com");
    const good = await signIn(jsonRequest("/api/auth/sign-in", "POST", { body: { email: "in@example.com", password: PASSWORD } }), undefined);
    expect(good.status).toBe(200);
    const wrong = await signIn(jsonRequest("/api/auth/sign-in", "POST", { body: { email: "in@example.com", password: "wrong password!" } }), undefined);
    const unknown = await signIn(jsonRequest("/api/auth/sign-in", "POST", { body: { email: "nobody@example.com", password: "wrong password!" } }), undefined);
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(await wrong.json()).toMatchObject({ error: { code: "INVALID_CREDENTIALS" } });
    expect(((await unknown.json()) as { error: { message: string } }).error.message).toBe("The email or password is incorrect");
  }, 60_000);

  test("signing out ends the session", async () => {
    const created = await register("out@example.com");
    const cookie = cookieFrom(created);
    const out = await signOut(jsonRequest("/api/auth/sign-out", "POST", { cookie }), undefined);
    expect(out.headers.get("set-cookie")).toContain("Max-Age=0");
    const after = await me(jsonRequest("/api/auth/me", "GET", { cookie }), undefined);
    expect(((await after.json()) as { user: unknown }).user).toBeNull();
  }, 30_000);

  test("limits repeated failed sign-ins and says when to retry", async () => {
    await register("limit@example.com");
    const ip = freshIp();
    const attempt = () => signIn(jsonRequest("/api/auth/sign-in", "POST", { ip, body: { email: "limit@example.com", password: "wrong password!" } }), undefined);
    const statuses: number[] = [];
    for (let index = 0; index < 6; index += 1) statuses.push((await attempt()).status);
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
    const blocked = await attempt();
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
  }, 60_000);
});

describe("password reset", () => {
  test("a reset link works once, changes the password and ends old sessions", async () => {
    const created = await register("reset@example.com");
    const oldCookie = cookieFrom(created);
    const delivered: string[] = [];
    hooks.onPasswordResetRequested = ({ resetUrl }) => {
      delivered.push(resetUrl);
    };
    const unknown = await forgotPassword(jsonRequest("/api/auth/forgot-password", "POST", { body: { email: "ghost@example.com" } }), undefined);
    expect(unknown.status).toBe(202);
    expect(delivered).toEqual([]);
    const known = await forgotPassword(jsonRequest("/api/auth/forgot-password", "POST", { body: { email: "reset@example.com" } }), undefined);
    expect(known.status).toBe(202);
    const token = new URL(delivered[0] ?? "").searchParams.get("token") ?? "";
    expect(token.length).toBeGreaterThan(16);
    const newPassword = "a brand new password";
    const done = await resetPassword(jsonRequest("/api/auth/reset-password", "POST", { body: { token, password: newPassword } }), undefined);
    expect(done.status).toBe(200);
    const reused = await resetPassword(jsonRequest("/api/auth/reset-password", "POST", { body: { token, password: "another new password" } }), undefined);
    expect(reused.status).toBe(400);
    const oldLogin = await signIn(jsonRequest("/api/auth/sign-in", "POST", { body: { email: "reset@example.com", password: PASSWORD } }), undefined);
    const newLogin = await signIn(jsonRequest("/api/auth/sign-in", "POST", { body: { email: "reset@example.com", password: newPassword } }), undefined);
    expect([oldLogin.status, newLogin.status]).toEqual([401, 200]);
    const stale = await me(jsonRequest("/api/auth/me", "GET", { cookie: oldCookie }), undefined);
    expect(((await stale.json()) as { user: unknown }).user).toBeNull();
    delete hooks.onPasswordResetRequested;
  }, 120_000);

  test("an unknown or malformed token is refused", async () => {
    const response = await resetPassword(jsonRequest("/api/auth/reset-password", "POST", { body: { token: "x".repeat(40), password: "a brand new password" } }), undefined);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "INVALID_RESET_TOKEN" } });
  }, 30_000);
});

describe("connecting on demand", () => {
  test("the rate limiter opens its own database connection, as a freshly started server needs", async () => {
    await mongoose.disconnect();
    expect(mongoose.connection.readyState).toBe(0);
    const { enforceRateLimit } = await import("../core/security");
    await enforceRateLimit(`connect-check:${freshIp()}`, { limit: 1, windowMs: 60_000 });
    expect(mongoose.connection.readyState).toBe(1);
  }, 30_000);
});

describe("seeding an admin", () => {
  test("ensureUser creates an admin who can sign in, and keeps the password on a second call", async () => {
    const admin = await ensureUser({ email: "Admin@Example.com", password: "admin password 123", role: "admin" });
    expect(admin).toMatchObject({ email: "admin@example.com", role: "admin" });
    await ensureUser({ email: "admin@example.com", password: "different password", role: "admin" });
    const login = await signIn(jsonRequest("/api/auth/sign-in", "POST", { body: { email: "admin@example.com", password: "admin password 123" } }), undefined);
    expect(login.status).toBe(200);
    expect(await SessionModel.countDocuments({})).toBeGreaterThan(0);
    expect(ORIGIN).toBe("http://localhost:3000");
  }, 60_000);
});
