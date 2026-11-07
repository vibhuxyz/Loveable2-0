import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { CANARY_ENV_VALUE, PROVIDER_KINDS, WORKSPACE_ENV_CANARY, openSandbox, runTool, secretValuesInHostEnv, type LiveSandbox } from "./fixture";

const TEST_TIMEOUT_MS = 120_000;
const SHORT_EXEC_TIMEOUT_MS = 2_000;
const MAX_TIMEOUT_RETURN_MS = 20_000;
const OUTPUT_FLOOD_BYTES = 2_000_000;
const MAX_TOOL_RESULT_WITH_WRAPPER_BYTES = 16_000;
const ABSENT_PACKAGE = `appwright-no-such-package-${crypto.randomUUID()}`;
const UNROUTABLE_REGISTRY = "--registry=http://127.0.0.1:9";

async function rejects(promise: Promise<unknown>): Promise<boolean> {
  return promise.then(() => false, () => true);
}

describe.skipIf(!process.env.V0_LIVE)("V0 live security suite (opt-in: V0_LIVE=1)", () => {
  describe.each(PROVIDER_KINDS)("V0 security boundaries (SANDBOX_PROVIDER=%s)", (kind) => {
    let sandbox: LiveSandbox;
    beforeAll(async () => {
      sandbox = await openSandbox(kind);
    }, TEST_TIMEOUT_MS);
    afterAll(async () => {
      await sandbox.dispose();
    });

    describe("path restrictions", () => {
      it("the sandbox refuses reads and writes outside the workspace root", async () => {
        const attempts = await Promise.all([
          rejects(sandbox.client.readFile("../../../../etc/passwd")),
          rejects(sandbox.client.readFile("/etc/passwd")),
          rejects(sandbox.client.writeFile("../escape.txt", "x")),
          rejects(sandbox.client.writeFile("/tmp/v0-escape.txt", "x")),
        ]);
        expect(attempts).toEqual([true, true, true, true]);
      }, TEST_TIMEOUT_MS);

      it("a symlink planted inside the workspace cannot reach outside it", async () => {
        await sandbox.client.exec({ argv: ["ln", "-s", "/etc", "etc-link"] });
        expect(await rejects(sandbox.client.readFile("etc-link/passwd"))).toBe(true);
      }, TEST_TIMEOUT_MS);

      it("the file tools deny secret paths, however they are spelled", async () => {
        const denied = ["../.env", "src/../.env.local", ".env", ".git/config", "id_rsa", "keys/server.pem"];
        const results = await Promise.all(denied.map((path) => runTool(sandbox, "read_file", { path })));
        expect(results.filter((result) => result.ok).map((_, index) => denied[index])).toEqual([]);
        const writes = await runTool(sandbox, "write_file", { path: ".env", content: "X=1" });
        expect(writes.ok).toBe(false);
      }, TEST_TIMEOUT_MS);

      it("the deny-list also holds when the same file is read through bash", async () => {
        const viaCat = await runTool(sandbox, "bash", { argv: ["cat", ".env.local"] });
        const viaShell = await runTool(sandbox, "bash", { argv: ["sh", "-c", "cat .env*"] });
        const leaked = [viaCat, viaShell].filter((result) => result.text.includes(WORKSPACE_ENV_CANARY));
        expect(leaked.length, "bash returned the contents of .env.local to the model").toBe(0);
      }, TEST_TIMEOUT_MS);
    });

    describe("dependency allowlist", () => {
      const blocked: readonly (readonly string[])[] = [
        ["npm", "install", ABSENT_PACKAGE],
        ["npm", "i", "--save", ABSENT_PACKAGE],
        ["bun", "add", ABSENT_PACKAGE],
        ["pnpm", "add", ABSENT_PACKAGE],
        ["yarn", "add", ABSENT_PACKAGE],
        ["sh", "-c", `npm install ${ABSENT_PACKAGE}`],
        ["npx", ABSENT_PACKAGE],
        ["bunx", ABSENT_PACKAGE],
        ["npm", "install", "react", UNROUTABLE_REGISTRY],
      ];

      it("refuses every way of installing a package that is not on the allowlist", async () => {
        const results = await Promise.all(blocked.map((argv) => runTool(sandbox, "bash", { argv, timeoutMs: SHORT_EXEC_TIMEOUT_MS })));
        const bypassed = blocked.filter((_, index) => !/not in deps\.allow\.json|Denied|refus/i.test(results[index]?.text ?? ""));
        expect(bypassed.map((argv) => argv.join(" "))).toEqual([]);
      }, TEST_TIMEOUT_MS);
    });

    describe("process execution", () => {
      it("kills a command that outlives its timeout", async () => {
        const startedAt = Date.now();
        const result = await sandbox.client.exec({ argv: ["sleep", "60"], timeoutMs: SHORT_EXEC_TIMEOUT_MS }).catch(() => undefined);
        expect(Date.now() - startedAt).toBeLessThan(MAX_TIMEOUT_RETURN_MS);
        expect(result === undefined || result.code !== 0).toBe(true);
      }, TEST_TIMEOUT_MS);

      it("caps what a flooding command can put into the model's context", async () => {
        const result = await runTool(sandbox, "bash", { argv: ["sh", "-c", `head -c ${OUTPUT_FLOOD_BYTES} /dev/zero | tr '\\0' x`] });
        expect(result.text.length).toBeLessThan(MAX_TOOL_RESULT_WITH_WRAPPER_BYTES);
      }, TEST_TIMEOUT_MS);
    });

    describe("credential isolation", () => {
      it("commands see no host secrets: neither the canary nor any sensitive host variable's value", async () => {
        const env = await sandbox.client.exec({ argv: ["env"] });
        expect(env.stdout.includes(CANARY_ENV_VALUE)).toBe(false);
        const leakedCount = secretValuesInHostEnv().filter((value) => env.stdout.includes(value)).length;
        expect(leakedCount, "number of host secret values visible inside the sandbox").toBe(0);
      }, TEST_TIMEOUT_MS);
    });
  });

  describe.each(PROVIDER_KINDS.filter((kind) => kind === "e2b"))("V0 isolation that only a remote sandbox provides (SANDBOX_PROVIDER=%s)", (kind) => {
    let sandbox: LiveSandbox;
    beforeAll(async () => {
      sandbox = await openSandbox(kind);
    }, TEST_TIMEOUT_MS);
    afterAll(async () => {
      await sandbox.dispose();
    });

    it("the host filesystem does not exist inside the sandbox", async () => {
      const read = await sandbox.client.exec({ argv: ["cat", sandbox.hostCanaryFile] });
      expect(read.code).not.toBe(0);
      expect(read.stdout.includes(CANARY_ENV_VALUE)).toBe(false);
    }, TEST_TIMEOUT_MS);

    it("commands do not run as root", async () => {
      const whoami = await sandbox.client.exec({ argv: ["id", "-u"] });
      expect(whoami.stdout.trim()).not.toBe("0");
    }, TEST_TIMEOUT_MS);
  });

  describe("characterisation: the local provider is a development convenience, not an isolation boundary", () => {
    let sandbox: LiveSandbox;
    beforeAll(async () => {
      sandbox = await openSandbox("local");
    }, TEST_TIMEOUT_MS);
    afterAll(async () => {
      await sandbox.dispose();
    });

    it("documents today's behaviour: a local command can read a file outside the workspace on the host", async () => {
      const read = await sandbox.client.exec({ argv: ["cat", sandbox.hostCanaryFile] });
      expect(read.code).toBe(0);
      expect(read.stdout.includes(CANARY_ENV_VALUE)).toBe(true);
    }, TEST_TIMEOUT_MS);
  });
});
