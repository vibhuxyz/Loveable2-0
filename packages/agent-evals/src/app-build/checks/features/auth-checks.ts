import { E2E_PASSWORD } from "../../api";
import { AUTH_CONFIG_FILE, AUTH_PAGES, ERROR_PAGE_MARKERS, ME_PATH, SIGN_IN_PATH, SIGN_UP_PATH, WRONG_PASSWORD } from "../constants";
import type { CheckContext, Credentials, SignedInUser } from "../context";
import { AuthConfigShape, createHttpSession, readModuleConfig } from "../support";
import { expectStatus, failed, passed, type CheckResult } from "../types";

export interface AuthCheckOutcome {
  readonly results: readonly CheckResult[];
  readonly customer: SignedInUser | undefined;
}

function readUser(json: unknown): { email?: unknown; role?: unknown } | undefined {
  if (typeof json !== "object" || json === null || !("user" in json)) return undefined;
  const { user } = json;
  return typeof user === "object" && user !== null ? user : undefined;
}

async function pagesRender(context: CheckContext): Promise<CheckResult[]> {
  const session = createHttpSession(context.baseUrl);
  return Promise.all(
    AUTH_PAGES.map(async (path) => {
      const response = await session.request({ method: "GET", path });
      const hasError = ERROR_PAGE_MARKERS.some((marker) => response.text.includes(marker));
      return response.status === 200 && !hasError ? passed(`page ${path} renders`) : failed(`page ${path} renders`, `status ${response.status}${hasError ? ", error page" : ""}`);
    }),
  );
}

export async function runAuthChecks(context: CheckContext): Promise<AuthCheckOutcome> {
  const credentials: Credentials = { email: `customer-${context.runLabel}-${Date.now()}@example.com`, password: E2E_PASSWORD };
  const results: CheckResult[] = await pagesRender(context);
  const session = createHttpSession(context.baseUrl);
  const signUp = await session.request({ method: "POST", path: SIGN_UP_PATH, json: credentials });
  const expectedRole = (await readModuleConfig(context.workspaceDir, AUTH_CONFIG_FILE, AuthConfigShape))?.defaultRole;
  const createdUser = readUser(signUp.json);
  results.push(expectStatus("sign up", signUp.status, [201], signUp.text));
  results.push(
    createdUser?.role !== undefined && createdUser.role === expectedRole
      ? passed("new users get the default role", String(expectedRole))
      : failed("new users get the default role", `expected ${String(expectedRole)}, got ${String(createdUser?.role)}`),
  );
  const me = await session.request({ method: "GET", path: ME_PATH });
  results.push(
    readUser(me.json)?.email === credentials.email ? passed("session identifies the signed-in user") : failed("session identifies the signed-in user", `status ${me.status}: ${me.text.slice(0, 160)}`),
  );
  const wrong = await createHttpSession(context.baseUrl).request({ method: "POST", path: SIGN_IN_PATH, json: { email: credentials.email, password: WRONG_PASSWORD } });
  results.push(expectStatus("wrong password is rejected", wrong.status, [401], wrong.text));
  const returning = createHttpSession(context.baseUrl);
  const signIn = await returning.request({ method: "POST", path: SIGN_IN_PATH, json: credentials });
  results.push(expectStatus("sign in", signIn.status, [200], signIn.text));
  return { results, customer: signIn.status === 200 ? { credentials, session: returning } : undefined };
}
