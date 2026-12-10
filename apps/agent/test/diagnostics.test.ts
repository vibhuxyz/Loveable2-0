import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "bun:test";
import { AppServerError } from "@repo/browser";
import { createAppHttpRequestTool, createCheckEnvironmentTool, openRepairDiagnostics } from "../src/worker/diagnostics";

const SECRET = "sk_live_super_secret_value";
const external = Bun.serve({ port: 0, fetch: () => new Response("external reached") });
const app = Bun.serve({
  port: 0,
  fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/login") return Response.redirect(`${external.url.origin}/oauth?token=${SECRET}`, 302);
    if (pathname === "/old") return new Response(null, { status: 307, headers: { location: "/api/todos" } });
    if (pathname === "/api/todos") return Response.json({ todos: [], apiKey: SECRET });
    return new Response("not found", { status: 404 });
  },
});
const baseUrl = app.url.origin;
const CTX = { runtime: {} as never };

afterAll(() => {
  app.stop(true);
  external.stop(true);
});

describe("app_http_request", () => {
  const tool = createAppHttpRequestTool(baseUrl, [SECRET]);

  it("follows same-origin redirects and redacts secrets in the body", async () => {
    const output = await tool.execute({ path: "/old" }, CTX);
    expect(output).toContain("307 → /api/todos");
    expect(output).toContain("→ 200");
    expect(output).not.toContain(SECRET);
  });

  it("reports a cross-origin redirect without following it or leaking its query", async () => {
    const output = await tool.execute({ path: "/login" }, CTX);
    expect(output).toContain("redirect to another origin");
    expect(output).not.toContain("external reached");
    expect(output).toContain("(query and fragment hidden)");
    expect(output).not.toContain(SECRET);
  });

  it("refuses absolute URLs on another origin", async () => {
    expect(await tool.execute({ path: `${external.url.origin}/` }, CTX)).toStartWith("Error: Only the app itself");
  });
});

describe("openRepairDiagnostics", () => {
  it("keeps offline tools when the dev server fails and never echoes env values", async () => {
    const diagnostics = await openRepairDiagnostics(
      { worktreeDir: "/nonexistent", projectId: "p1", outputDir: "/tmp/unused", signal: new AbortController().signal },
      {
        appEnv: async () => ({ AUTH_SECRET: SECRET }),
        startDevServer: async () => {
          throw new AppServerError(`crashed with ${SECRET}`);
        },
        openController: async () => {
          throw new Error("must not open a browser");
        },
      },
    );
    expect(diagnostics.tools.map((tool) => tool.name)).toEqual(["check_environment", "check_database"]);
    expect(diagnostics.notes.join(" ")).not.toContain(SECRET);
    expect(diagnostics.notes.join(" ")).toContain("[redacted]");
  });
});

describe("check_environment", () => {
  it("lists present and missing keys without values", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "aw-env-"));
    await writeFile(path.join(dir, ".env.example"), "MONGODB_URI=\nAUTH_SECRET=\nGOOGLE_CLIENT_ID=\n");
    await writeFile(path.join(dir, ".env.local"), `GOOGLE_CLIENT_ID=${SECRET}\n`);
    const output = await createCheckEnvironmentTool(dir, { MONGODB_URI: "mongodb://x" }).execute({}, CTX);
    expect(output).toBe("present: GOOGLE_CLIENT_ID, MONGODB_URI\nmissing: AUTH_SECRET");
  });
});
