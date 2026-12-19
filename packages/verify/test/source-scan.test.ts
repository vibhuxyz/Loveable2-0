import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "bun:test";
import { findHardcodedSecrets, findSourceViolations, findUnknownGatewayRoutes } from "../src";

describe("findHardcodedSecrets", () => {
  it("flags fallback constants and literal fallbacks for secret env vars", () => {
    const text = ['const AUTH_SECRET_FALLBACK = "dev-secret";', "const port = process.env.PORT ?? \"3000\";", 'const key = process.env.AUTH_SECRET || "changeme";'].join("\n");
    const errors = findHardcodedSecrets("src/auth/session.ts", text);
    expect(errors.map((error) => error.line)).toEqual([1, 3]);
    expect(errors[1]?.message).toContain("process.env.AUTH_SECRET falls back");
  });
});

describe("findUnknownGatewayRoutes", () => {
  const allowed = new Set(["/v1/integrations/email/send"]);

  it("flags gateway paths the contract does not list and names the valid ones", () => {
    const errors = findUnknownGatewayRoutes("src/a.ts", 'fetch(`${api}/v1/integrations/auth/google`)\nfetch(`${api}/v1/integrations/email/send`)', allowed);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toContain("/v1/integrations/auth/google is not a Loveable2.0 gateway route");
    expect(errors[0]?.message).toContain("/v1/integrations/email/send");
  });

  it("ignores dynamic gateway helpers", () => {
    expect(findUnknownGatewayRoutes("src/a.ts", "fetch(`${api}/v1/integrations/${path}`)", allowed)).toEqual([]);
  });
});

describe("findSourceViolations", () => {
  it("scans src recursively and skips node_modules", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "aw-scan-"));
    await mkdir(path.join(dir, "src/lib"), { recursive: true });
    await mkdir(path.join(dir, "src/node_modules/x"), { recursive: true });
    await writeFile(path.join(dir, "src/lib/auth.ts"), 'export const AUTH_SECRET_FALLBACK = "x";\n');
    await writeFile(path.join(dir, "src/node_modules/x/index.js"), 'const AUTH_SECRET_FALLBACK = "x";\n');
    const errors = await findSourceViolations(dir);
    expect(errors.map((error) => error.file)).toEqual(["src/lib/auth.ts"]);
  });

  it("reports a file too large to scan instead of skipping it", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "aw-scan-big-"));
    await mkdir(path.join(dir, "src"), { recursive: true });
    await writeFile(path.join(dir, "src/huge.ts"), "x".repeat(600 * 1024));
    const errors = await findSourceViolations(dir);
    expect(errors[0]?.message).toContain("over the 524288-byte scan limit");
  });
});
