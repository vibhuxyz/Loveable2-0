import { E2E_PASSWORD } from "../../api";
import { ADMIN_ROLE, CRUD_CONFIG_FILE, CRUD_PATH, SIGN_IN_PATH, SIGN_UP_PATH } from "../constants";
import type { CheckContext, SignedInUser } from "../context";
import { CrudConfigShape, createHttpSession, promoteToAdmin, readModuleConfig, sampleRecord } from "../support";
import { expectStatus, failed, passed, skipped, type CheckResult } from "../types";

export interface CrudOutcome {
  readonly results: readonly CheckResult[];
  readonly admin: SignedInUser | undefined;
}

const CRUD_CHECK_NAMES = [
  "anonymous visitors cannot create records",
  "customers cannot create records",
  "admin can create a record",
  "admin sees the created record in the list",
  "admin can delete the record",
] as const;

function skipAll(detail: string): CrudOutcome {
  return { results: CRUD_CHECK_NAMES.map((name) => skipped(name, detail)), admin: undefined };
}

function createdId(json: unknown): string | undefined {
  if (typeof json !== "object" || json === null || !("item" in json)) return undefined;
  const { item } = json;
  return typeof item === "object" && item !== null && "id" in item && typeof item.id === "string" ? item.id : undefined;
}

function listContains(json: unknown, id: string): boolean {
  if (typeof json !== "object" || json === null || !("items" in json) || !Array.isArray(json.items)) return false;
  return json.items.some((item: unknown) => typeof item === "object" && item !== null && "id" in item && item.id === id);
}

async function signInAdmin(context: CheckContext): Promise<{ admin: SignedInUser | undefined; failure: string | undefined }> {
  const credentials = { email: `admin-${context.runLabel}-${Date.now()}@example.com`, password: E2E_PASSWORD };
  const session = createHttpSession(context.baseUrl);
  const signUp = await session.request({ method: "POST", path: SIGN_UP_PATH, json: credentials });
  if (signUp.status !== 201) return { admin: undefined, failure: `admin sign up returned ${signUp.status}` };
  const promoted = await promoteToAdmin({ workspaceDir: context.workspaceDir, email: credentials.email, projectEnv: context.projectEnv });
  if (!promoted.ok) return { admin: undefined, failure: promoted.detail };
  const fresh = createHttpSession(context.baseUrl);
  const signIn = await fresh.request({ method: "POST", path: SIGN_IN_PATH, json: credentials });
  return signIn.status === 200 ? { admin: { credentials, session: fresh }, failure: undefined } : { admin: undefined, failure: `admin sign in returned ${signIn.status}` };
}

export async function runCrudChecks(context: CheckContext, customer: SignedInUser | undefined): Promise<CrudOutcome> {
  const config = await readModuleConfig(context.workspaceDir, CRUD_CONFIG_FILE, CrudConfigShape);
  const entries = Object.entries(config?.resources ?? {});
  const adminManaged = entries.find(([, resource]) => resource.access.create.includes(ADMIN_ROLE) && !resource.access.create.includes("public"));
  const [key, resource] = adminManaged ?? entries[0] ?? [];
  if (!key || !resource) return skipAll("the built app has no CRUD resource configured");
  const body = sampleRecord(resource.fields, String(Date.now()));
  const path = `${CRUD_PATH}/${key}`;
  const results: CheckResult[] = [];
  const anonymous = await createHttpSession(context.baseUrl).request({ method: "POST", path, json: body });
  results.push(expectStatus(CRUD_CHECK_NAMES[0], anonymous.status, [401, 403], anonymous.text));
  if (customer) {
    const denied = await customer.session.request({ method: "POST", path, json: body });
    results.push(expectStatus(CRUD_CHECK_NAMES[1], denied.status, [403], denied.text));
  } else {
    results.push(skipped(CRUD_CHECK_NAMES[1], "no signed-in customer"));
  }
  const { admin, failure } = await signInAdmin(context);
  if (!admin) return { results: [...results, failed(CRUD_CHECK_NAMES[2], failure ?? "no admin"), skipped(CRUD_CHECK_NAMES[3], "no admin"), skipped(CRUD_CHECK_NAMES[4], "no admin")], admin };
  const created = await admin.session.request({ method: "POST", path, json: body });
  const id = createdId(created.json);
  results.push(created.status === 201 && id ? passed(CRUD_CHECK_NAMES[2], `${key} ${id}`) : failed(CRUD_CHECK_NAMES[2], `status ${created.status}: ${created.text.slice(0, 240)}`));
  if (!id) return { results: [...results, skipped(CRUD_CHECK_NAMES[3], "nothing was created"), skipped(CRUD_CHECK_NAMES[4], "nothing was created")], admin };
  const listed = await admin.session.request({ method: "GET", path });
  results.push(listed.status === 200 && listContains(listed.json, id) ? passed(CRUD_CHECK_NAMES[3]) : failed(CRUD_CHECK_NAMES[3], `status ${listed.status}, record ${listContains(listed.json, id) ? "found" : "missing"}`));
  const removed = await admin.session.request({ method: "DELETE", path: `${path}/${id}` });
  results.push(expectStatus(CRUD_CHECK_NAMES[4], removed.status, [200, 204], removed.text));
  return { results, admin };
}
