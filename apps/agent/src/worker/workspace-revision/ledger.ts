import type { VerificationIdentity } from "@repo/contracts";
import type { BrowserRevision, RevisionState, RevisionViolation } from "./types";

const states = new Map<string, RevisionState>();

export function resetRevisions(worktreeDir: string): void {
  states.set(worktreeDir, {});
}

export function revisionState(worktreeDir: string): RevisionState {
  return states.get(worktreeDir) ?? {};
}

export function recordCompileVerified(worktreeDir: string, identity: VerificationIdentity): void {
  const { violation } = revisionState(worktreeDir);
  states.set(worktreeDir, { compile: identity, ...(violation ? { violation } : {}) });
}

export function recordBrowserChecked(worktreeDir: string, browser: BrowserRevision): void {
  states.set(worktreeDir, { ...revisionState(worktreeDir), browser });
}

export function recordViolation(worktreeDir: string, violation: RevisionViolation): void {
  const current = revisionState(worktreeDir);
  if (current.violation) return;
  states.set(worktreeDir, { ...current, violation });
}

export function clearRevisions(worktreeDir: string): void {
  states.delete(worktreeDir);
}
