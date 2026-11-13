import type { Runtime } from "@repo/agent-core";
import { MODULE_PROJECT_MARKER_PATH } from "@repo/modules";
import { loadEjectedLayers } from "../app-config-file";
import { isNotFoundError } from "../is-not-found";
import { LIST_TIMEOUT_MS, MAX_REPORTED_PATHS, READ_ONLY_COMMANDS } from "./constants";
import { diffLockedSnapshots, hasLockedFileChanges, type LockedFileChanges, type LockedSnapshot } from "./diff";
import { snapshotLockedFiles } from "./snapshot";

type Settled<T> = { ok: true; value: T } | { ok: false; error: unknown };

async function isModuleProject(runtime: Runtime): Promise<boolean> {
  try {
    await runtime.readFile(MODULE_PROJECT_MARKER_PATH);
    return true;
  } catch (error) {
    if (isNotFoundError(error)) return false;
    throw error;
  }
}

async function restore(runtime: Runtime, before: LockedSnapshot, changes: LockedFileChanges): Promise<void> {
  const rewrites = [...changes.changed, ...changes.removed];
  await Promise.all(rewrites.map((path) => runtime.writeFile(path, before.get(path) ?? "")));
  if (changes.added.length > 0) await runtime.exec(["rm", "-f", "--", ...changes.added], { timeoutMs: LIST_TIMEOUT_MS });
}

function listPaths(label: string, paths: readonly string[]): string[] {
  if (paths.length === 0) return [];
  const shown = paths.slice(0, MAX_REPORTED_PATHS).join(", ");
  const rest = paths.length > MAX_REPORTED_PATHS ? ` (+${paths.length - MAX_REPORTED_PATHS} more)` : "";
  return [`${label}: ${shown}${rest}`];
}

function violationMessage(argv: readonly string[], changes: LockedFileChanges): string {
  const details = [...listPaths("changed", changes.changed), ...listPaths("created", changes.added), ...listPaths("deleted", changes.removed)];
  return [
    `Shell command "${argv.join(" ")}" modified locked prebuilt code and was reverted.`,
    ...details,
    "Locked code changes only by version upgrade or after it is ejected. Use update_config for settings or extend.ts for code.",
  ].join(" ");
}

function isReadOnlyCommand(argv: readonly string[]): boolean {
  const [binary] = argv;
  return binary !== undefined && READ_ONLY_COMMANDS.has(binary);
}

export async function withLockedFilesGuard<T>(runtime: Runtime, argv: readonly string[], run: () => Promise<T>): Promise<T> {
  if (isReadOnlyCommand(argv) || !(await isModuleProject(runtime))) return run();
  const ejected = await loadEjectedLayers(runtime);
  const before = await snapshotLockedFiles(runtime, ejected);
  const settled: Settled<T> = await run().then(
    (value) => ({ ok: true, value }) as const,
    (error: unknown) => ({ ok: false, error }) as const,
  );
  const changes = diffLockedSnapshots(before, await snapshotLockedFiles(runtime, ejected));
  if (hasLockedFileChanges(changes)) {
    await restore(runtime, before, changes);
    throw new Error(violationMessage(argv, changes));
  }
  if (!settled.ok) throw settled.error;
  return settled.value;
}
