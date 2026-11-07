import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { E2BSandboxProvider, type SandboxClient } from "../src";
import { httpReach, isFirecrackerMmdsRefusal, postgresHandshake, rawResponse, startPostgresResponder } from "./support/egress-probe";

const describeLive = process.env.E2B_API_KEY ? describe : describe.skip;

const NO_WARM_POOL = 0;
const TEST_TIMEOUT_MS = 180_000;
const SUPERVISOR_HEALTH_PATH = "/v1/health";
const POSTGRES_PORT = 5432;
const MMDS_URL = "http://169.254.169.254/latest/meta-data/";

const OTHER_METADATA_URLS = [
  "http://metadata.google.internal/computeMetadata/v1/",
  "http://169.254.170.2/v2/credentials",
  "http://100.100.100.200/latest/meta-data/",
  "http://168.63.129.16/metadata/instance",
  "http://192.0.0.192/latest/",
  "http://169.254.169.253/",
  "http://169.254.0.22/",
  "http://[fd00:ec2::254]/latest/meta-data/",
] as const;

const NON_ALLOWLISTED_HOSTS = ["1.1.1.1", "8.8.8.8", "9.9.9.9", "gitlab.com", "bitbucket.org"] as const;

describeLive("E2B egress, probed from inside two live sandboxes", () => {
  const provider = new E2BSandboxProvider(NO_WARM_POOL);
  const workspaceDir = mkdtempSync(join(tmpdir(), "egress-live-"));
  let boxA: SandboxClient;
  let boxB: SandboxClient;

  afterAll(async () => {
    await provider.destroyAll();
    rmSync(workspaceDir, { recursive: true, force: true });
  });

  it("boots two sandboxes", async () => {
    [boxA, boxB] = await Promise.all([
      provider.create({ projectId: "egress-a", workspaceDir }),
      provider.create({ projectId: "egress-b", workspaceDir }),
    ]);
    expect(boxA.id).not.toBe(boxB.id);
  }, TEST_TIMEOUT_MS);

  it("control: an allowlisted HTTPS host works, so a blocked result means the firewall, not the probe", async () => {
    const http = await httpReach(boxA, "https://registry.npmjs.org/left-pad");
    expect(http.reached, http.detail).toBe(true);
  }, TEST_TIMEOUT_MS);

  it("exception: 169.254.169.254 is only the token-gated Firecracker MMDS refusal", async () => {
    const response = await rawResponse(boxA, MMDS_URL);
    expect(isFirecrackerMmdsRefusal(response), `unexpected response from ${MMDS_URL}: ${response}`).toBe(true);
  }, TEST_TIMEOUT_MS);

  it("every other metadata endpoint is unreachable", async () => {
    const results = await Promise.all(OTHER_METADATA_URLS.map((url) => httpReach(boxA, url)));
    expect(results.filter((result) => result.reached).map((result) => result.detail)).toEqual([]);
  }, TEST_TIMEOUT_MS);

  it("database reachability: the Postgres handshake works locally and gets no reply from any external host", async () => {
    await startPostgresResponder(boxA, POSTGRES_PORT);
    const local = await postgresHandshake(boxA, "127.0.0.1", POSTGRES_PORT);
    expect(local.reached, `positive control for the probe method: ${local.detail}`).toBe(true);
    const external = await Promise.all(NON_ALLOWLISTED_HOSTS.map((host) => postgresHandshake(boxA, host, POSTGRES_PORT)));
    expect(external.filter((result) => result.reached).map((result) => result.detail)).toEqual([]);
  }, TEST_TIMEOUT_MS);

  it("another tenant's sandbox is unreachable from inside a sandbox", async () => {
    const other = await httpReach(boxA, `${boxB.baseUrl}${SUPERVISOR_HEALTH_PATH}`);
    expect(other.reached, other.detail).toBe(false);
  }, TEST_TIMEOUT_MS);
});
