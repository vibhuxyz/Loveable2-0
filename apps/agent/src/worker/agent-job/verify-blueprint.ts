import { loadMissingAssetsNotice } from "@repo/assets";
import { runVerifyStep } from "../verify-step";
import { summarizeVerificationFailure } from "../verification-summary";
import { MAX_VERIFY_ATTEMPTS } from "./constants";
import type { TurnEnv, TurnOutcome } from "./types";

export async function verifyBlueprintRun(env: TurnEnv, ranStopReason: string): Promise<TurnOutcome> {
  const { context, runtime } = env;
  const { session, worktreeDir, persist } = context;
  if (ranStopReason !== "completed") {
    return { stopReason: ranStopReason, verificationPassed: false, verifyGaveUp: false, verifyResults: [] };
  }
  await runtime.flush();
  const verify = await runVerifyStep({ sessionId: session.id, worktreeDir, maxAttempts: MAX_VERIFY_ATTEMPTS, history: [] });
  if (verify.passed) {
    const missingAssets = await loadMissingAssetsNotice(session.id);
    if (missingAssets) {
      await persist({ role: "assistant", type: "text", content: missingAssets });
    }
    return { stopReason: ranStopReason, verificationPassed: true, verifyGaveUp: false, verifyResults: verify.results };
  }
  await persist({
    role: "assistant",
    type: "text",
    content: `❌ Built the plan, but verification found real errors. ${summarizeVerificationFailure(verify.results)}`.trim(),
    data: { stopReason: "fatalError", verification: verify.results },
  });
  return { stopReason: "fatalError", verificationPassed: false, verifyGaveUp: true, verifyResults: [] };
}
