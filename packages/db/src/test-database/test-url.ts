import { TEST_DATABASE_SUFFIX } from "./constants";

const DATABASE_NAME = /^[a-z][a-z0-9_]{0,62}$/;

export type TestDatabaseUrl = { readonly ok: true; readonly url: string; readonly name: string } | { readonly ok: false; readonly reason: string };

export function databaseNameOf(url: string): string | undefined {
  if (!URL.canParse(url)) return undefined;
  const name = new URL(url).pathname.replace(/^\//, "");
  return DATABASE_NAME.test(name) ? name : undefined;
}

export function isTestDatabaseUrl(url: string): boolean {
  return databaseNameOf(url)?.endsWith(TEST_DATABASE_SUFFIX) ?? false;
}

function withDatabase(url: string, name: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${name}`;
  return parsed.toString();
}

export function resolveTestDatabaseUrl(env: Readonly<Record<string, string | undefined>>): TestDatabaseUrl {
  const explicit = env.TEST_DATABASE_URL;
  const base = env.DATABASE_URL;
  if (!explicit && !base) return { ok: false, reason: "Neither TEST_DATABASE_URL nor DATABASE_URL is set." };
  const baseName = base ? databaseNameOf(base) : undefined;
  const url = explicit ?? (base && baseName && !baseName.endsWith(TEST_DATABASE_SUFFIX) ? withDatabase(base, `${baseName}${TEST_DATABASE_SUFFIX}`) : base);
  const name = url ? databaseNameOf(url) : undefined;
  if (!url || !name) return { ok: false, reason: "The test database URL has no valid database name (lowercase letters, digits and _)." };
  if (!name.endsWith(TEST_DATABASE_SUFFIX)) return { ok: false, reason: `Refusing to use "${name}" for tests: its name must end with ${TEST_DATABASE_SUFFIX}.` };
  return { ok: true, url, name };
}

export function maintenanceUrlOf(url: string, maintenanceDatabase: string): string {
  return withDatabase(url, maintenanceDatabase);
}
