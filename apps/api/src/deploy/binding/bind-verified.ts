import { VerificationIdentitySchema } from "@repo/contracts";
import type { BindingFailure, CommitFacts, VerifiedBinding } from "./types";

const SHORT_SHA_LENGTH = 8;

function refuse(reason: BindingFailure, sha: string, detail: string): VerifiedBinding {
  return { ok: false, reason, message: `The verification record for ${sha.slice(0, SHORT_SHA_LENGTH)} does not match the repository (${reason}): ${detail}` };
}

export function bindVerified(sha: string, verifiedIdentity: unknown, facts: CommitFacts): VerifiedBinding {
  const identity = VerificationIdentitySchema.safeParse(verifiedIdentity);
  if (!identity.success) return refuse("missing-identity", sha, "no valid verification identity was stored for it");
  if (facts.treeHash === null) return refuse("commit-missing", sha, "the commit is no longer in the repository");
  if (facts.treeHash !== identity.data.treeHash) {
    return refuse("tree-mismatch", sha, `its files (${facts.treeHash}) differ from the verified files (${identity.data.treeHash})`);
  }
  if (!facts.isOnMain) return refuse("not-on-main", sha, "the commit is no longer part of main");
  return { ok: true, identity: identity.data };
}
