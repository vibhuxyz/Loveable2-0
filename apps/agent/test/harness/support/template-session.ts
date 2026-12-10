import { rm } from "node:fs/promises";
import type { JobFenceRef } from "@repo/db";
import type { LocalSandboxProvider } from "@repo/sandbox";
import { projectRepoPath, sessionBranchName, sessionWorktreePath, workspacePath } from "@repo/workspace";
import { createDbFixture, createFencedTurn, uniqueStamp, type DbFixture } from "./db-fixture";
import { addSessionWorktree, createTemplateApp, writeFiles } from "./git-fixture";
import { runCleanup, type CleanupStep } from "./lifecycle";
import { openLocalSandbox, withoutMirror, type FlushableRuntime } from "./local-sandbox";

export interface TemplateSession {
  readonly db: DbFixture;
  readonly repoDir: string;
  readonly worktreeDir: string;
  readonly runtime: FlushableRuntime;
  readonly fence: JobFenceRef;
  readonly baseSha: string;
}

async function buildSession(provider: LocalSandboxProvider, db: DbFixture, files: Readonly<Record<string, string>>): Promise<TemplateSession> {
  const repoDir = projectRepoPath(db.projectId);
  const worktreeDir = sessionWorktreePath(db.projectId, db.sessionId);
  const baseSha = await createTemplateApp(repoDir);
  await addSessionWorktree(repoDir, worktreeDir, sessionBranchName(db.sessionId));
  await writeFiles(worktreeDir, files);
  const runtime = withoutMirror(await openLocalSandbox(provider, worktreeDir));
  const fence = await createFencedTurn(db, baseSha);
  return { db, repoDir, worktreeDir, runtime, fence, baseSha };
}

export async function openTemplateSession(provider: LocalSandboxProvider, label: string, files: Readonly<Record<string, string>>): Promise<TemplateSession> {
  const db = await createDbFixture(uniqueStamp(label));
  try {
    return await buildSession(provider, db, files);
  } catch (error) {
    await runCleanup([
      ["delete fixture rows", () => db.cleanup()],
      ["remove project workspace", () => rm(workspacePath(db.projectId), { recursive: true, force: true })],
    ]).catch((cleanupError: unknown) => {
      throw new AggregateError([error, cleanupError], "template session setup failed, and so did its cleanup");
    });
    throw error;
  }
}

export function templateCleanup(provider: LocalSandboxProvider, session: TemplateSession | undefined, extraDirs: readonly string[] = []): CleanupStep[] {
  return [
    ["stop local sandboxes", () => provider.destroyAll()],
    ["delete fixture rows", () => session?.db.cleanup()],
    ["remove project workspace", () => (session ? rm(workspacePath(session.db.projectId), { recursive: true, force: true }) : undefined)],
    ...extraDirs.map((dir): CleanupStep => [`remove ${dir}`, () => rm(dir, { recursive: true, force: true })]),
  ];
}
