import type { VerificationIdentity } from "@repo/contracts";
import { lastVerifiedMerge, projectConflictPaths, recordDeployAudit, verifiedMergeRecord } from "@repo/db";
import { MAIN_REF, revParse } from "@repo/tools";
import { projectRepoPath } from "@repo/workspace";
import { bindVerified, commitFacts, type VerifiedBinding } from "./binding";
import { collectCommitFiles } from "./commit-files";
import { decideDeploy } from "./decide-deploy";
import { headVerdict } from "./head-verdict";
import type { DeployBody } from "./schema";
import type { DeployErrorCode, DeployFile } from "./types";

const MAX_LISTED_CONFLICTS = 10;

export type DeploySource =
  | { readonly ok: true; readonly sha: string; readonly files: readonly DeployFile[]; readonly identity: VerificationIdentity | null }
  | { readonly ok: false; readonly status: 409 | 422; readonly code: DeployErrorCode; readonly message: string; readonly lastVerifiedSha: string | null };

type Refusal = Extract<DeploySource, { ok: false }>;

async function bindToRecord(projectId: string, repoDir: string, sha: string): Promise<VerifiedBinding> {
  const [record, facts] = await Promise.all([verifiedMergeRecord(projectId, sha), commitFacts(repoDir, sha)]);
  return bindVerified(sha, record?.verifiedIdentity, facts);
}

async function conflictRefusal(projectId: string): Promise<Refusal | null> {
  const paths = await projectConflictPaths(projectId);
  if (paths.length === 0) return null;
  const listed = paths.slice(0, MAX_LISTED_CONFLICTS).join(", ");
  const message = `An interrupted file write could not be recovered (${listed}), so this project cannot be deployed until those files are restored.`;
  return { ok: false, status: 422, code: "UNRESOLVED_WORKSPACE_CONFLICT", message, lastVerifiedSha: null };
}

export async function resolveDeploySource(input: { projectId: string; userId: string; body: DeployBody }): Promise<DeploySource> {
  const repoDir = projectRepoPath(input.projectId);
  const headSha = await revParse(repoDir, MAIN_REF);
  if (!headSha) return { ok: false, status: 409, code: "NO_COMMITS", message: "This project has no committed version on main yet.", lastVerifiedSha: null };
  const conflict = await conflictRefusal(input.projectId);
  if (conflict) return conflict;
  const lastVerifiedSha = (await lastVerifiedMerge(input.projectId))?.mergeSha ?? null;
  const verdict = await headVerdict({ projectId: input.projectId, repoDir, headSha, lastVerifiedSha });
  const decision = decideDeploy(input.body, { headSha, headVerdict: verdict, lastVerifiedSha });
  if (decision.kind === "refuse") return { ok: false, status: 422, code: decision.code, message: decision.message, lastVerifiedSha: decision.lastVerifiedSha };
  const binding = decision.audit ? null : await bindToRecord(input.projectId, repoDir, decision.sha);
  if (binding && !binding.ok) return { ok: false, status: 422, code: "VERIFICATION_RECORD_MISMATCH", message: binding.message, lastVerifiedSha };
  const collected = await collectCommitFiles(repoDir, decision.sha);
  if (!collected.ok) return { ok: false, status: 422, code: collected.code, message: collected.message, lastVerifiedSha };
  if (decision.audit) {
    await recordDeployAudit({ projectId: input.projectId, userId: input.userId, commitSha: decision.sha, verdict: decision.audit.verdict, reason: decision.audit.reason });
  }
  return { ok: true, sha: decision.sha, files: collected.files, identity: binding?.ok ? binding.identity : null };
}
