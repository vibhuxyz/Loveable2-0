import { $ } from "bun";
import { resolve } from "node:path";

const CHAOS_DATABASE = "appwright_chaos";
const POSTGRES_CONTAINER = "appwright-postgres-1";
const REPO_ROOT = resolve(import.meta.dir, "../../../..");

function chaosDatabaseUrl(baseUrl: string): string {
  const url = new URL(baseUrl);
  url.pathname = `/${CHAOS_DATABASE}`;
  return url.toString();
}

async function ensureDatabase(): Promise<void> {
  const create = `psql -U "$POSTGRES_USER" -d postgres -c "CREATE DATABASE ${CHAOS_DATABASE}"`;
  const result = await $`docker exec ${POSTGRES_CONTAINER} sh -c ${create}`.nothrow().quiet();
  const output = `${result.stdout}${result.stderr}`;
  if (result.exitCode !== 0 && !output.includes("already exists")) throw new Error(`Cannot create ${CHAOS_DATABASE}: ${output.slice(0, 300)}`);
}

async function main(): Promise<void> {
  const baseUrl = process.env.DATABASE_URL;
  if (!baseUrl) throw new Error("DATABASE_URL is not set");
  const databaseUrl = chaosDatabaseUrl(baseUrl);
  await ensureDatabase();
  const env = { ...process.env, DATABASE_URL: databaseUrl, CHAOS: "1" };
  const migrate = await $`bunx prisma migrate deploy`.cwd(`${REPO_ROOT}/packages/db`).env(env).nothrow().quiet();
  if (migrate.exitCode !== 0) throw new Error(`migrate failed: ${migrate.stderr.toString().slice(0, 400)}`);
  const files = process.argv.slice(2);
  const targets = files.length > 0 ? files : ["apps/agent/test/chaos", "apps/api/test/chaos"];
  const run = Bun.spawn(["bun", "test", ...targets], { cwd: REPO_ROOT, env, stdout: "inherit", stderr: "inherit" });
  process.exit(await run.exited);
}

await main();
