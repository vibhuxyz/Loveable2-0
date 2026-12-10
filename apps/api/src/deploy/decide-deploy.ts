import { canPublish, canPublishWithAcknowledgement } from "@repo/contracts";
import type { DeployBody } from "./schema";
import type { DeployDecision, DeployFacts } from "./types";

const SHORT_SHA_LENGTH = 8;

function short(sha: string): string {
  return sha.slice(0, SHORT_SHA_LENGTH);
}

function lastVerifiedHint(lastVerifiedSha: string | null): string {
  return lastVerifiedSha ? ` You can deploy the last verified version (${short(lastVerifiedSha)}) instead.` : "";
}

function deployLastVerified(facts: DeployFacts): DeployDecision {
  if (!facts.lastVerifiedSha) {
    return { kind: "refuse", code: "NO_VERIFIED_REVISION", message: "No version of this app has passed verification yet, so there is nothing verified to deploy.", lastVerifiedSha: null };
  }
  return { kind: "deploy", sha: facts.lastVerifiedSha };
}

export function decideDeploy(body: DeployBody, facts: DeployFacts): DeployDecision {
  if (body.target === "last-verified") return deployLastVerified(facts);
  if (canPublish(facts.headVerdict)) return { kind: "deploy", sha: facts.headSha };
  if (!canPublishWithAcknowledgement(facts.headVerdict)) {
    return {
      kind: "refuse",
      code: "NOT_VERIFIED",
      message: `The latest version (${short(facts.headSha)}) failed verification, so it cannot be deployed.${lastVerifiedHint(facts.lastVerifiedSha)}`,
      lastVerifiedSha: facts.lastVerifiedSha,
    };
  }
  if (!body.acknowledgeUnchecked) {
    return {
      kind: "refuse",
      code: "UNCHECKED_NEEDS_ACKNOWLEDGEMENT",
      message: `The latest version (${short(facts.headSha)}) was not checked in a browser. Confirm to deploy it anyway.${lastVerifiedHint(facts.lastVerifiedSha)}`,
      lastVerifiedSha: facts.lastVerifiedSha,
    };
  }
  const verdict = facts.headVerdict === "unchecked" ? "unchecked" : "unknown";
  return { kind: "deploy", sha: facts.headSha, audit: { verdict, reason: `owner acknowledged deploying a ${facts.headVerdict} version` } };
}
