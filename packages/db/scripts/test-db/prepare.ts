import path from "node:path";
import { SQL } from "bun";
import { config } from "dotenv";
import { MAINTENANCE_DATABASE, maintenanceUrlOf, resolveTestDatabaseUrl } from "../../src/test-database";

const DB_PACKAGE_DIR = path.resolve(import.meta.dir, "../..");
config({ path: path.resolve(DB_PACKAGE_DIR, "../../.env") });

const resolved = resolveTestDatabaseUrl(process.env);
if (!resolved.ok) throw new Error(resolved.reason);
const admin = new SQL(maintenanceUrlOf(resolved.url, MAINTENANCE_DATABASE));
try {
  const existing = await admin`SELECT 1 FROM pg_database WHERE datname = ${resolved.name}`;
  if (existing.length === 0) {
    await admin.unsafe(`CREATE DATABASE "${resolved.name}"`);
    process.stdout.write(`created database ${resolved.name}\n`);
  }
} finally {
  await admin.close();
}
const migrate = Bun.spawn(["bunx", "--bun", "prisma", "migrate", "deploy"], {
  cwd: DB_PACKAGE_DIR,
  env: { ...process.env, DATABASE_URL: resolved.url },
  stdout: "inherit",
  stderr: "inherit",
});
process.exitCode = await migrate.exited;
