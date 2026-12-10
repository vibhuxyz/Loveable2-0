import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { prisma, type JobFenceRef } from "@repo/db";
import { LocalSandboxProvider } from "@repo/sandbox";
import type { PersistFields } from "../../src/worker/persist";
import { mergeCandidate } from "../../src/worker/verified-merge";
import { createFencedTurn } from "./support/db-fixture";
import { commitAll, git, treeOf, writeFiles } from "./support/git-fixture";
import { CLEANUP_TIMEOUT_MS, REVERIFY_TIMEOUT_MS, SETUP_TIMEOUT_MS, required, runCleanup } from "./support/lifecycle";
import { openTemplateSession, templateCleanup, type TemplateSession } from "./support/template-session";
import { FIXED_TODOS } from "./support/todo-app";

const ABOUT_PAGE = "src/app/about/page.tsx";
const NOTES_PAGE = "src/app/notes/page.tsx";
const NOTES_ROUTE = "src/app/notes/route.ts";
const STATIC_PAGE = (title: string) =>
  `export default function Page() {\n  return (\n    <main>\n      <h1>${title}</h1>\n      <p>This ${title.toLowerCase()} page explains what the app does and who keeps it running.</p>\n    </main>\n  );\n}\n`;
const JSON_ROUTE = "export function GET(): Response {\n  return Response.json({ notes: [] });\n}\n";

describe("harness: main advances before the merge (template app, real reverification)", () => {
  const provider = new LocalSandboxProvider();
  const rows: PersistFields[] = [];
  let session: TemplateSession | undefined;
  const current = () => required(session, "template session");

  beforeAll(async () => {
    session = await openTemplateSession(provider, "main", {});
  }, SETUP_TIMEOUT_MS);

  afterAll(() => runCleanup(templateCleanup(provider, session)), CLEANUP_TIMEOUT_MS);

  async function candidateAndAdvance(candidate: Readonly<Record<string, string>>, onMain: Readonly<Record<string, string>>) {
    const { db, repoDir, worktreeDir, baseSha } = current();
    await writeFiles(worktreeDir, candidate);
    const candidateSha = await commitAll(worktreeDir, "agent: candidate");
    const verifiedTreeHash = await treeOf(worktreeDir);
    await git(repoDir, "checkout", "-q", "main");
    await writeFiles(repoDir, onMain);
    const advancedMain = await commitAll(repoDir, "another session merged first");
    const fence: JobFenceRef = await createFencedTurn(db, baseSha);
    const context = { fence, projectId: db.projectId, sessionId: db.sessionId, worktreeSessionId: db.sessionId, worktreeDir, persist: async (fields: PersistFields) => void rows.push(fields) };
    const outcome = await mergeCandidate(context, { verdict: { kind: "verified" }, candidateSha, verifiedTreeHash });
    return { outcome, fence, advancedMain, verifiedTreeHash };
  }

  async function mergeCheckWorktrees(): Promise<string[]> {
    return (await git(current().repoDir, "worktree", "list", "--porcelain")).split("\n").filter((line) => line.includes("merge-check-"));
  }

  it("11a. a combined result that passes the real build and browser check is merged, with its own verified identity", async () => {
    const { repoDir } = current();
    const { outcome, fence, verifiedTreeHash } = await candidateAndAdvance({ "src/app/todos/page.tsx": FIXED_TODOS }, { [ABOUT_PAGE]: STATIC_PAGE("About") });
    expect(outcome).toMatchObject({ kind: "merged", reverified: true, verdict: { kind: "verified" } });
    const mainTree = await treeOf(repoDir, "main");
    expect(mainTree).not.toBe(verifiedTreeHash);
    expect(await git(repoDir, "show", `main:${ABOUT_PAGE}`)).toContain("About");
    expect(await git(repoDir, "show", "main:src/app/todos/page.tsx")).toContain("Todos");
    const record = await prisma.turnRecord.findUniqueOrThrow({ where: { jobId: fence.jobId }, select: { mergeSha: true, verifiedIdentity: true } });
    expect(record.mergeSha).toBe(await git(repoDir, "rev-parse", "main"));
    expect(record.verifiedIdentity).toMatchObject({ treeHash: mainTree });
    expect(await mergeCheckWorktrees()).toEqual([]);
  }, REVERIFY_TIMEOUT_MS);

  it("11b. a combined result that fails the real build is blocked and main is left untouched", async () => {
    const { repoDir } = current();
    const { outcome, fence, advancedMain } = await candidateAndAdvance({ [NOTES_PAGE]: STATIC_PAGE("Notes") }, { [NOTES_ROUTE]: JSON_ROUTE });
    expect(outcome).toMatchObject({ kind: "blocked", verdict: { kind: "blocked", reason: "main-advanced-reverify-failed" } });
    expect(await git(repoDir, "rev-parse", "main")).toBe(advancedMain);
    const record = await prisma.turnRecord.findUniqueOrThrow({ where: { jobId: fence.jobId }, select: { mergeSha: true } });
    expect(record.mergeSha).toBeNull();
    expect(rows.at(-1)?.content).toContain("Not merged");
    expect(await mergeCheckWorktrees()).toEqual([]);
  }, REVERIFY_TIMEOUT_MS);
});
