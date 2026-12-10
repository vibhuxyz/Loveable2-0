import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { E2BSandboxProvider, isLiveE2BEnabled } from "../src";

const describeLive = isLiveE2BEnabled() ? describe : describe.skip;

const NO_WARM_POOL = 0;
const EXEC_TIMEOUT_MS = 5_000;
const MAX_FAILURE_LATENCY_MS = 20_000;
const TEST_TIMEOUT_MS = 90_000;

describeLive("E2B chaos: the sandbox dies mid-session", () => {
  const provider = new E2BSandboxProvider(NO_WARM_POOL);
  const workspaceDir = mkdtempSync(join(tmpdir(), "chaos-live-"));

  afterAll(async () => {
    await provider.destroyAll();
    rmSync(workspaceDir, { recursive: true, force: true });
  });

  it(
    "fails the next call with an error, quickly, and leaves other sandboxes working",
    async () => {
      const [victim, survivor] = await Promise.all([
        provider.create({ projectId: "chaos-victim", workspaceDir }),
        provider.create({ projectId: "chaos-survivor", workspaceDir }),
      ]);
      await victim.writeFile("before-kill.txt", "written while alive");

      await provider.destroy(victim.id);

      const startedAt = Date.now();
      const outcome = await victim.exec({ argv: ["echo", "after-kill"], timeoutMs: EXEC_TIMEOUT_MS }).then(
        () => "succeeded",
        (error: unknown) => (error instanceof Error ? "rejected" : "rejected-non-error"),
      );
      const elapsedMs = Date.now() - startedAt;

      expect(outcome, "a call to a dead sandbox must be rejected with an Error").toBe("rejected");
      expect(elapsedMs, "a dead sandbox must fail fast, not hang").toBeLessThan(MAX_FAILURE_LATENCY_MS);

      const stillWorks = await survivor.exec({ argv: ["echo", "alive"] });
      expect(stillWorks.stdout.trim()).toBe("alive");
    },
    TEST_TIMEOUT_MS,
  );
});
