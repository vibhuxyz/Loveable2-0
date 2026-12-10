import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "bun:test";
import { GATEWAY_PATHS } from "@repo/contracts";

const RUNTIME_DIR = path.join(import.meta.dir, "../src/routes/integrations/runtime");
const ROUTE = /\.post\("(\/v1\/integrations\/[^"]+)"/g;
const PROVIDER_CALLBACK = "/webhooks/";

describe("integration gateway contract", () => {
  it("lists exactly the gateway routes the API serves to generated apps", () => {
    const served = readdirSync(RUNTIME_DIR)
      .filter((file) => file.endsWith(".ts"))
      .sort()
      .flatMap((file) => [...readFileSync(path.join(RUNTIME_DIR, file), "utf8").matchAll(ROUTE)].map((match) => match[1] ?? ""))
      .filter((route) => !route.includes(PROVIDER_CALLBACK));
    expect(served.sort()).toEqual([...GATEWAY_PATHS].sort());
  });
});
