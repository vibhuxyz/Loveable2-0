import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { E2BSandboxProvider, type SandboxClient } from "../src";

const hasKey = Boolean(process.env.E2B_API_KEY);
const describeLive = hasKey ? describe : describe.skip;

const NO_WARM_POOL = 0;
const PROBE_TIMEOUT_SECONDS = 8;
const TEST_TIMEOUT_MS = 120_000;
const ALLOWED_URL = "https://registry.npmjs.org/left-pad";
const METADATA_URL = "http://169.254.169.254/latest/meta-data/";
const PUBLIC_NON_ALLOWLISTED_URL = "https://example.com";
const CONTROL_PLANE_POSTGRES = "host.docker.internal:5432";
const SUPERVISOR_HEALTH_PATH = "/v1/health";
const MICROVM_METADATA_SERVER = "Server: Firecracker API";
const UNAUTHORIZED_STATUS_LINE = "HTTP/1.1 401";

function probeCommand(url: string): readonly string[] {
  return ["curl", "-sS", "-o", "/dev/null", "-m", String(PROBE_TIMEOUT_SECONDS), "-w", "%{http_code}", url];
}

async function reach(sandbox: SandboxClient, url: string): Promise<{ readonly reached: boolean; readonly detail: string }> {
  const result = await sandbox.exec({ argv: [...probeCommand(url)] });
  const status = result.stdout.trim();
  const reached = result.code === 0 && /^[1-5]\d\d$/.test(status);
  return { reached, detail: `exit=${result.code} http=${status} stderr=${result.stderr.trim().slice(0, 120)}` };
}

async function metadataResponseHead(sandbox: SandboxClient): Promise<string> {
  const result = await sandbox.exec({ argv: ["curl", "-si", "-m", String(PROBE_TIMEOUT_SECONDS), METADATA_URL] });
  return result.code === 0 ? result.stdout.split("\n").slice(0, 3).join("\n") : `unreachable (exit ${result.code})`;
}

function isTokenGatedMicrovmMetadata(head: string): boolean {
  return head.startsWith(UNAUTHORIZED_STATUS_LINE) && head.includes(MICROVM_METADATA_SERVER);
}

describeLive("E2B egress, probed from inside two sandboxes", () => {
  const provider = new E2BSandboxProvider(NO_WARM_POOL);
  const workspaceDir = mkdtempSync(join(tmpdir(), "egress-live-"));

  afterAll(async () => {
    await provider.destroyAll();
    rmSync(workspaceDir, { recursive: true, force: true });
  });

  it(
    "reaches the allowlist but not metadata, the open internet, control-plane Postgres or another sandbox",
    async () => {
      const [boxA, boxB] = await Promise.all([
        provider.create({ projectId: "egress-a", workspaceDir }),
        provider.create({ projectId: "egress-b", workspaceDir }),
      ]);

      const [allowed, metadataHead, publicSite, postgres, otherTenant] = await Promise.all([
        reach(boxA, ALLOWED_URL),
        metadataResponseHead(boxA),
        reach(boxA, PUBLIC_NON_ALLOWLISTED_URL),
        reach(boxA, `http://${CONTROL_PLANE_POSTGRES}`),
        reach(boxA, `${boxB.baseUrl}${SUPERVISOR_HEALTH_PATH}`),
      ]);

      expect(allowed.reached, `allowlisted host must work: ${allowed.detail}`).toBe(true);
      const isMetadataSafe = metadataHead.startsWith("unreachable") || isTokenGatedMicrovmMetadata(metadataHead);
      expect(isMetadataSafe, `metadata must be unreachable or the token-gated microVM service: ${metadataHead}`).toBe(true);
      expect(publicSite.reached, `open internet must be blocked: ${publicSite.detail}`).toBe(false);
      expect(postgres.reached, `control-plane Postgres must be blocked: ${postgres.detail}`).toBe(false);
      expect(otherTenant.reached, `another sandbox must be blocked: ${otherTenant.detail}`).toBe(false);
    },
    TEST_TIMEOUT_MS,
  );
});
