import type { VerificationResult } from "@repo/contracts";
import type { WorkspaceVerifier } from "../postgres";
import { createSerialQueue } from "./serial-queue";

export type VerifyWorkspace = (
  workspaceDir: string,
) => Promise<readonly VerificationResult[]>;

export function createWorkspaceVerifier(
  workspaceDir: string,
  verifyWorkspace: VerifyWorkspace,
): WorkspaceVerifier {
  const queue = createSerialQueue();
  return () => queue.run(() => verifyWorkspace(workspaceDir));
}
