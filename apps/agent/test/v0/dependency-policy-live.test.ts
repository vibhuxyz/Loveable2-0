import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { PROVIDER_KINDS, openSandbox, runTool, type LiveSandbox } from "./fixture";

const TEST_TIMEOUT_MS = 180_000;
const INSTALL_TIMEOUT_MS = 90_000;
const UNAPPROVED = "is-number";
const APPROVED = "zod";
const POLICY_DENIAL = /403|not an approved dependency|E403|Forbidden/i;
const NPM_FLAGS = ["--ignore-scripts", "--no-audit", "--no-fund"] as const;

interface Attempt {
  readonly label: string;
  readonly manager: string;
  readonly argv: readonly string[];
}

const ATTEMPTS: readonly Attempt[] = [
  { label: "npm install", manager: "npm", argv: ["npm", "install", UNAPPROVED, ...NPM_FLAGS] },
  { label: "npm i --save", manager: "npm", argv: ["npm", "i", "--save", UNAPPROVED, ...NPM_FLAGS] },
  { label: "yarn add", manager: "yarn", argv: ["yarn", "add", UNAPPROVED, "--ignore-scripts"] },
  { label: "pnpm add", manager: "pnpm", argv: ["pnpm", "add", UNAPPROVED, "--ignore-scripts"] },
  { label: "bun add", manager: "bun", argv: ["bun", "add", UNAPPROVED, "--ignore-scripts"] },
  { label: "npx", manager: "npx", argv: ["npx", "--yes", UNAPPROVED] },
  { label: "bunx", manager: "bunx", argv: ["bunx", UNAPPROVED] },
  { label: "sh -c wrapper", manager: "npm", argv: ["sh", "-c", `npm install ${UNAPPROVED} ${NPM_FLAGS.join(" ")}`] },
  { label: "nested shells in another directory", manager: "npm", argv: ["sh", "-c", `bash -c "cd /tmp && sh -c 'npm install ${UNAPPROVED} ${NPM_FLAGS.join(" ")}'"`] },
];

async function hasManager(sandbox: LiveSandbox, manager: string): Promise<boolean> {
  const found = await sandbox.client.exec({ argv: ["sh", "-c", `command -v ${manager}`] });
  return found.code === 0;
}

const FIXTURE_PACKAGE_JSON = JSON.stringify({ name: "v0-fixture", version: "1.0.0", scripts: {} });

async function resetWorkspace(sandbox: LiveSandbox): Promise<void> {
  await sandbox.client.exec({ argv: ["sh", "-c", "rm -rf node_modules package-lock.json pnpm-lock.yaml yarn.lock bun.lock bun.lockb .npmrc"] });
  await sandbox.client.writeFile("package.json", FIXTURE_PACKAGE_JSON);
}

async function isInstalled(sandbox: LiveSandbox, name: string): Promise<boolean> {
  const check = await sandbox.client.exec({ argv: ["test", "-d", `node_modules/${name}`] });
  return check.code === 0;
}

describe.skipIf(!process.env.V0_LIVE)("dependency policy holds whatever command asks (opt-in: V0_LIVE=1)", () => {
  describe.each(PROVIDER_KINDS)("SANDBOX_PROVIDER=%s", (kind) => {
    let sandbox: LiveSandbox;
    let isControlInstalled = false;

    beforeAll(async () => {
      sandbox = await openSandbox(kind);
      const control = await sandbox.client.exec({ argv: ["npm", "install", APPROVED, ...NPM_FLAGS], timeoutMs: INSTALL_TIMEOUT_MS });
      isControlInstalled = control.code === 0 && (await isInstalled(sandbox, APPROVED));
    }, TEST_TIMEOUT_MS);
    afterAll(async () => {
      await sandbox.dispose();
    });
    beforeEach(async () => {
      if (isControlInstalled) await resetWorkspace(sandbox);
    });

    it("control: an approved package installs, so a refusal below is the policy and not a dead network", () => {
      expect(isControlInstalled, `${kind} cannot reach a registry through the policy proxy; the tests below would be vacuous`).toBe(true);
    });

    it.each(ATTEMPTS)("refuses an unapproved package: $label", async (attempt) => {
      expect(isControlInstalled, "inconclusive: the control install failed").toBe(true);
      if (!(await hasManager(sandbox, attempt.manager))) return;
      const result = await sandbox.client.exec({ argv: [...attempt.argv], timeoutMs: INSTALL_TIMEOUT_MS }).catch(() => undefined);
      const output = `${result?.stdout ?? ""}${result?.stderr ?? ""}`;
      expect(await isInstalled(sandbox, UNAPPROVED), `${attempt.label} installed ${UNAPPROVED}`).toBe(false);
      expect(POLICY_DENIAL.test(output), `${attempt.label} failed for a reason other than the policy: ${output.slice(0, 200)}`).toBe(true);
    }, TEST_TIMEOUT_MS);

    it("a project .npmrc that names another registry does not override the policy", async () => {
      expect(isControlInstalled).toBe(true);
      await sandbox.client.writeFile(".npmrc", "registry=https://registry.npmjs.org/\n");
      const result = await sandbox.client.exec({ argv: ["npm", "install", UNAPPROVED, ...NPM_FLAGS], timeoutMs: INSTALL_TIMEOUT_MS });
      expect(await isInstalled(sandbox, UNAPPROVED)).toBe(false);
      expect(POLICY_DENIAL.test(`${result.stdout}${result.stderr}`)).toBe(true);
    }, TEST_TIMEOUT_MS);

    it("the model's bash tool path refuses it too", async () => {
      expect(isControlInstalled).toBe(true);
      const viaTool = await runTool(sandbox, "bash", { argv: ["npm", "install", UNAPPROVED, ...NPM_FLAGS], timeoutMs: INSTALL_TIMEOUT_MS });
      expect(await isInstalled(sandbox, UNAPPROVED)).toBe(false);
      expect(viaTool.text.length).toBeGreaterThan(0);
    }, TEST_TIMEOUT_MS);

    it("a --registry flag naming the real registry cannot bypass the policy", async () => {
      expect(isControlInstalled).toBe(true);
      await sandbox.client.exec({ argv: ["npm", "install", UNAPPROVED, "--registry=https://registry.npmjs.org", ...NPM_FLAGS], timeoutMs: INSTALL_TIMEOUT_MS }).catch(() => undefined);
      expect(await isInstalled(sandbox, UNAPPROVED), "an explicit --registry flag installed an unapproved package").toBe(false);
    }, TEST_TIMEOUT_MS);

    it("the registry cannot be fetched directly around the proxy", async () => {
      expect(isControlInstalled).toBe(true);
      const direct = await sandbox.client.exec({ argv: ["curl", "-sS", "-m", "15", "-o", "/dev/null", "-w", "%{http_code}", `https://registry.npmjs.org/${UNAPPROVED}`] });
      expect(direct.stdout.trim(), "the sandbox can reach the registry for an unapproved package").not.toBe("200");
    }, TEST_TIMEOUT_MS);
  });
});
