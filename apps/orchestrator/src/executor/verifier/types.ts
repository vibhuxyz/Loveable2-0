import type { VerificationResult } from "@repo/contracts";

export type LintTarget =
  | { kind: "paths"; paths: readonly string[] }
  | { kind: "project" }
  | { kind: "none" };

export interface WorkspaceChecks {
  install(cwd: string): Promise<VerificationResult>;
  typecheck(cwd: string, signal: AbortSignal): Promise<VerificationResult>;
  lint(cwd: string, paths: readonly string[] | undefined, signal: AbortSignal): Promise<VerificationResult>;
  build(cwd: string): Promise<VerificationResult>;
  lintTarget(cwd: string, owns: readonly string[]): Promise<LintTarget>;
}
