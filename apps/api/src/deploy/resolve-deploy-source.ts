import { lastVerifiedMergeSha, recordDeployAudit } from "@repo/db";
import { MAIN_REF, revParse } from "@repo/tools";
import { projectRepoPath } from "@repo/workspace";
import { collectCommitFiles } from "./commit-files";
import { decideDeploy } from "./decide-deploy";
import { headVerdict } from "./head-verdict";
import type { DeployBody } from "./schema";
import type { DeployErrorCode, DeployFile } from "./types";

export type DeploySource =
  | { readonly ok: true; readonly sha: string; readonly files: readonly DeployFile[] }
  | { readonly ok: false; readonly status: 409 | 422; readonly code: DeployErrorCode; readonly message: string; readonly lastVerifiedSha: string | null };

export async function resolveDeploySource(input: { projectId: string; userId: string; body: DeployBody }): Promise<DeploySource> {
  const repoDir = projectRepoPath(input.projectId);
  const headSha = await revParse(repoDir, MAIN_REF);
  if (!headSha) return { ok: false, status: 409, code: "NO_COMMITS", message: "This project has no committed version on main yet.", lastVerifiedSha: null };
  const lastVerifiedSha = await lastVerifiedMergeSha(input.projectId);
  const verdict = await headVerdict({ projectId: input.projectId, repoDir, headSha, lastVerifiedSha });
  const decision = decideDeploy(input.body, { headSha, headVerdict: verdict, lastVerifiedSha });
  if (decision.kind === "refuse") return { ok: false, status: 422, code: decision.code, message: decision.message, lastVerifiedSha: decision.lastVerifiedSha };
  const collected = await collectCommitFiles(repoDir, decision.sha);
  if (!collected.ok) return { ok: false, status: 422, code: collected.code, message: collected.message, lastVerifiedSha };
  if (decision.audit) {
    await recordDeployAudit({ projectId: input.projectId, userId: input.userId, commitSha: decision.sha, verdict: decision.audit.verdict, reason: decision.audit.reason });
  }
  return { ok: true, sha: decision.sha, files: collected.files };
}
