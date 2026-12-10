import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { $ } from "bun";
import { prisma } from "@repo/db";
import { resolveDeploySource } from "../src/deploy";
import { initProjectGit, projectRepoPath, workspacePath } from "../src/workspace/manager";

async function git(dir: string, ...args: string[]): Promise<string> {
  return (await $`git -C ${dir} ${args}`.quiet().text()).trim();
}

const IDENTITY_HASHES = { lockfileSha256: "none", buildIdSha256: "build", runtimeConfigSha256: "config" } as const;

describe("resolveDeploySource", () => {
  let userId = "";
  let projectId = "";
  let sessionId = "";
  let repoDir = "";
  let verifiedSha = "";
  let failedHead = "";

  beforeAll(async () => {
    const user = await prisma.user.create({ data: { email: `deploy-${Date.now()}@example.com`, hashPassword: "x" } });
    userId = user.id;
    const project = await prisma.project.create({ data: { name: "Deploy gate", workspacePath: "/tmp/deploy-gate", userId } });
    projectId = project.id;
    const session = await prisma.session.create({ data: { projectId } });
    sessionId = session.id;
    repoDir = projectRepoPath(projectId);
    await $`mkdir -p ${repoDir}`.quiet();
    await writeFile(path.join(repoDir, "README.md"), "verified\n");
    await initProjectGit(repoDir);
    verifiedSha = await git(repoDir, "rev-parse", "HEAD");
    const verifiedJob = await prisma.job.create({ data: { sessionId: session.id, projectId } });
    await prisma.turnRecord.create({ data: { jobId: verifiedJob.id, sessionId: session.id, projectId, verdict: "verified", mergeSha: verifiedSha, mergedAt: new Date("2026-12-01T00:00:00Z"), verifiedIdentity: { treeHash: await git(repoDir, "rev-parse", "HEAD^{tree}"), ...IDENTITY_HASHES } } });
    await git(repoDir, "checkout", "-q", "-b", "agent/failed");
    await writeFile(path.join(repoDir, "broken.ts"), "export const broken = true;\n");
    await git(repoDir, "add", "-A");
    await git(repoDir, "commit", "-q", "-m", "agent: broken");
    const failedCandidate = await git(repoDir, "rev-parse", "HEAD");
    const failedJob = await prisma.job.create({ data: { sessionId: session.id, projectId } });
    await prisma.turnRecord.create({ data: { jobId: failedJob.id, sessionId: session.id, projectId, verdict: "failed", commitSha: failedCandidate } });
    await git(repoDir, "checkout", "-q", "main");
    await git(repoDir, "merge", "-q", "--no-ff", "agent/failed", "-m", "manual merge from the Diff tab");
    failedHead = await git(repoDir, "rev-parse", "HEAD");
  });

  afterAll(async () => {
    await prisma.user.delete({ where: { id: userId } });
    await rm(workspacePath(projectId), { recursive: true, force: true });
  });

  it("refuses a head that merged a failed candidate, with and without acknowledgement, and writes no audit row", async () => {
    for (const acknowledgeUnchecked of [false, true]) {
      const source = await resolveDeploySource({ projectId, userId, body: { target: "head", acknowledgeUnchecked } });
      expect(source).toMatchObject({ ok: false, status: 422, code: "NOT_VERIFIED", lastVerifiedSha: verifiedSha });
    }
    expect(await prisma.deployAudit.count({ where: { projectId } })).toBe(0);
  });

  it("still refuses a hand edit committed on top of the failed merge", async () => {
    await writeFile(path.join(repoDir, "tweak.md"), "tweak\n");
    await git(repoDir, "add", "-A");
    await git(repoDir, "commit", "-q", "-m", "hand edit over the failed merge");
    for (const acknowledgeUnchecked of [false, true]) {
      expect(await resolveDeploySource({ projectId, userId, body: { target: "head", acknowledgeUnchecked } })).toMatchObject({ ok: false, code: "NOT_VERIFIED" });
    }
    await git(repoDir, "reset", "-q", "--hard", verifiedSha);
  });

  it("deploys exactly the files of the last verified commit", async () => {
    const source = await resolveDeploySource({ projectId, userId, body: { target: "last-verified", acknowledgeUnchecked: false } });
    if (!source.ok) throw new Error(source.message);
    expect(source.sha).toBe(verifiedSha);
    expect(source.files.map((file) => file.file)).toEqual(["README.md"]);
    expect(Buffer.from(source.files[0]?.data ?? "", "base64").toString()).toBe("verified\n");
    expect(failedHead).not.toBe(verifiedSha);
    expect(source.identity?.treeHash).toBe(await git(repoDir, "rev-parse", `${verifiedSha}^{tree}`));
  });

  async function newerVerifiedCommit(file: string, verifiedIdentity: Record<string, string> | undefined): Promise<{ sha: string; jobId: string }> {
    await writeFile(path.join(repoDir, file), `${file}\n`);
    await git(repoDir, "add", "-A");
    await git(repoDir, "commit", "-q", "-m", `merge ${file}`);
    const sha = await git(repoDir, "rev-parse", "HEAD");
    const job = await prisma.job.create({ data: { sessionId, projectId } });
    await prisma.turnRecord.create({ data: { jobId: job.id, sessionId, projectId, verdict: "verified", mergeSha: sha, mergedAt: new Date(), ...(verifiedIdentity ? { verifiedIdentity } : {}) } });
    return { sha, jobId: job.id };
  }

  async function forget(jobId: string): Promise<void> {
    await prisma.turnRecord.delete({ where: { jobId } });
    await git(repoDir, "reset", "-q", "--hard", verifiedSha);
  }

  const lastVerified = () => resolveDeploySource({ projectId, userId, body: { target: "last-verified", acknowledgeUnchecked: false } });
  const head = () => resolveDeploySource({ projectId, userId, body: { target: "head", acknowledgeUnchecked: false } });

  it("refuses a verified record with no identity or a different tree, for head and last-verified, without falling back", async () => {
    const { sha, jobId } = await newerVerifiedCommit("unbound.md", undefined);
    for (const source of [await lastVerified(), await head()]) {
      expect(source).toMatchObject({ ok: false, status: 422, code: "VERIFICATION_RECORD_MISMATCH", lastVerifiedSha: sha });
      expect(source.ok ? "" : source.message).toContain("missing-identity");
    }
    await prisma.turnRecord.update({ where: { jobId }, data: { verifiedIdentity: { treeHash: await git(repoDir, "rev-parse", `${verifiedSha}^{tree}`), ...IDENTITY_HASHES } } });
    const mismatched = await lastVerified();
    expect(mismatched).toMatchObject({ ok: false, code: "VERIFICATION_RECORD_MISMATCH" });
    expect(mismatched.ok ? "" : mismatched.message).toContain("tree-mismatch");
    await forget(jobId);
  });

  it("refuses a verified record whose commit was reset off main", async () => {
    const { sha, jobId } = await newerVerifiedCommit("reset.md", undefined);
    await prisma.turnRecord.update({ where: { jobId }, data: { verifiedIdentity: { treeHash: await git(repoDir, "rev-parse", `${sha}^{tree}`), ...IDENTITY_HASHES } } });
    expect(await head()).toMatchObject({ ok: true, sha });
    await git(repoDir, "reset", "-q", "--hard", verifiedSha);
    const offMain = await lastVerified();
    expect(offMain).toMatchObject({ ok: false, code: "VERIFICATION_RECORD_MISMATCH" });
    expect(offMain.ok ? "" : offMain.message).toContain("not-on-main");
    await forget(jobId);
  });

  it("refuses every deploy while a session has an unresolved journal conflict", async () => {
    const conflict = await prisma.toolMutation.create({ data: { mutationKey: `deploy-${sessionId}`, sessionId, path: "src/a.ts", preVersion: "pre", postSha256: "post", status: "conflicted" } });
    expect(await lastVerified()).toMatchObject({ ok: false, status: 422, code: "UNRESOLVED_WORKSPACE_CONFLICT" });
    await prisma.toolMutation.delete({ where: { id: conflict.id } });
    expect(await lastVerified()).toMatchObject({ ok: true, sha: verifiedSha });
  });

  it("records an audit row when the owner acknowledges an unknown head", async () => {
    await writeFile(path.join(repoDir, "note.md"), "hand edit\n");
    await git(repoDir, "add", "-A");
    await git(repoDir, "commit", "-q", "-m", "hand edit on main");
    const head = await git(repoDir, "rev-parse", "HEAD");
    expect(await resolveDeploySource({ projectId, userId, body: { target: "head", acknowledgeUnchecked: false } })).toMatchObject({ ok: false, code: "UNCHECKED_NEEDS_ACKNOWLEDGEMENT" });
    const source = await resolveDeploySource({ projectId, userId, body: { target: "head", acknowledgeUnchecked: true } });
    expect(source).toMatchObject({ ok: true, sha: head });
    const audits = await prisma.deployAudit.findMany({ where: { projectId } });
    expect(audits.map((audit) => [audit.commitSha, audit.verdict])).toEqual([[head, "unknown"]]);
  });
});
