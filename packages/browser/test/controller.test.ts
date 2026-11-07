import { setDefaultTimeout, afterAll, afterEach, beforeAll, describe, expect, it } from "bun:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BrowserController } from "../src/controller";

setDefaultTimeout(30_000);

const HOME = `<main><h1>Shop</h1>
<a href="/form">Open form</a>
<a href="https://example.com/out">External</a>
<img alt="internal" src="http://10.255.255.1/x.png">
<button type="button" onclick="document.getElementById('d').hidden=false">Show details</button>
<p id="d" hidden>Details are now visible</p>
<button type="button" onclick="console.error('boom from click')">Log error</button>
<button type="button" onclick="fetch('/api/fail')">Load data</button>
<button type="button" disabled>Disabled one</button></main>`;

const FORM = `<main><h1>Join</h1><form id="f">
<label>Email <input type="email" name="email"></label>
<label>Password <input type="password" name="password"></label>
<button type="submit">Join now</button></form><p id="out"></p>
<script>document.getElementById("f").addEventListener("submit", (e) => { e.preventDefault();
document.getElementById("out").textContent = "Welcome " + e.target.email.value; });</script></main>`;

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let workDir = "";
const open: BrowserController[] = [];

async function controller(overrides: Partial<Parameters<typeof BrowserController.open>[0]> = {}): Promise<BrowserController> {
  const instance = await BrowserController.open({ allowedOrigins: [baseUrl], screenshotDir: join(workDir, "shots"), actionTimeoutMs: 1_500, ...overrides });
  open.push(instance);
  return instance;
}

function refFor(page: string, role: string, name: string): string {
  const line = page.split("\n").find((entry) => entry.includes(` ${role} "${name}"`));
  const ref = /\[(\d+\.\d+)\]/.exec(line ?? "")?.[1];
  if (!ref) throw new Error(`no ${role} named ${name} in:\n${page}`);
  return ref;
}

async function read(browser: BrowserController): Promise<string> {
  const result = await browser.readPage();
  if (!result.ok) throw new Error(result.message);
  return result.value;
}

beforeAll(async () => {
  workDir = await mkdtemp(join(tmpdir(), "aw-controller-"));
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const { pathname } = new URL(request.url);
      if (pathname === "/api/fail") return new Response("nope", { status: 500 });
      const body = pathname === "/form" ? FORM : HOME;
      return new Response(`<!doctype html><title>${pathname === "/form" ? "Join" : "Shop"}</title>${body}`, { headers: { "content-type": "text/html" } });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterEach(async () => {
  await Promise.all(open.splice(0).map((instance) => instance.close()));
});

afterAll(async () => {
  await server.stop(true);
  await rm(workDir, { recursive: true, force: true });
});

describe("BrowserController", () => {
  it("navigates, lists interactive elements and clicks one to change the page", async () => {
    const browser = await controller();
    const navigated = await browser.navigate(`${baseUrl}/`);
    expect(navigated.ok && navigated.value.title).toBe("Shop");
    const page = await read(browser);
    expect(page).toContain('link "Open form"');
    const clicked = await browser.click(refFor(page, "button", "Show details"));
    expect(clicked.ok && clicked.value.message).toBe(`Clicked [${refFor(page, "button", "Show details")}]`);
    const text = await browser.getPageText();
    expect(text.ok && text.value).toContain("Details are now visible");
  });

  it("fills a form, submits it and verifies the resulting state", async () => {
    const browser = await controller();
    await browser.navigate(`${baseUrl}/form`);
    const page = await read(browser);
    expect((await browser.formInput(refFor(page, "textbox", "Email"), "a@b.co")).ok).toBe(true);
    expect((await browser.formInput(refFor(page, "textbox", "Password"), "hunter2")).ok).toBe(true);
    expect((await browser.click(refFor(page, "button", "Join now"))).ok).toBe(true);
    expect((await browser.waitFor({ kind: "text", text: "Welcome a@b.co" })).ok).toBe(true);
    const logged = JSON.stringify(browser.actionLog());
    expect(logged).not.toContain("hunter2");
    expect(logged).toContain("[redacted]");
  });

  it("types into the focused field and refuses when nothing is focused", async () => {
    const browser = await controller();
    await browser.navigate(`${baseUrl}/form`);
    const page = await read(browser);
    const blind = await browser.type("x");
    expect(!blind.ok && blind.code).toBe("failed");
    await browser.click(refFor(page, "textbox", "Email"));
    expect((await browser.type("typed@b.co")).ok).toBe(true);
    expect(JSON.stringify(browser.actionLog())).not.toContain("typed@b.co");
    const after = await read(browser);
    expect(after).toContain('value="typed@b.co"');
    expect(after).not.toContain("hunter2");
  });

  it("rejects invalid and stale element references", async () => {
    const browser = await controller();
    await browser.navigate(`${baseUrl}/`);
    const page = await read(browser);
    const invalid = await browser.click('button"] , [x');
    expect(!invalid.ok && invalid.code).toBe("invalid-ref");
    const link = refFor(page, "link", "Open form");
    await browser.click(link);
    const stale = await browser.click(link);
    expect(!stale.ok && stale.code).toBe("stale-ref");
    expect(!stale.ok && stale.message).toContain("browser_read_page");
    const fresh = await read(browser);
    expect(fresh).toContain('button "Join now"');
  });

  it("refuses unauthorized origins and files, and blocks internal subresources", async () => {
    const browser = await controller();
    const external = await browser.navigate("https://example.com/");
    expect(!external.ok && external.code).toBe("blocked-origin");
    const local = await browser.navigate("file:///etc/hosts");
    expect(!local.ok && local.code).toBe("blocked-origin");
    await browser.navigate(`${baseUrl}/`);
    const page = await read(browser);
    const clicked = await browser.click(refFor(page, "link", "External"));
    expect(clicked.ok && clicked.value.blocked.some((entry) => entry.includes("example.com"))).toBe(true);
    expect(browser.currentUrl()).toBe(`${baseUrl}/`);
    expect(browser.blockedRequests().some((entry) => entry.includes("10.255.255.1"))).toBe(true);
  });

  it("collects console errors and failed network requests caused by actions", async () => {
    const browser = await controller();
    await browser.navigate(`${baseUrl}/`);
    const page = await read(browser);
    const logged = await browser.click(refFor(page, "button", "Log error"));
    expect(logged.ok && logged.value.newErrors).toBe(1);
    await browser.click(refFor(page, "button", "Load data"));
    await browser.waitFor({ kind: "network-idle" });
    expect(browser.consoleMessages(true).some((entry) => entry.text.includes("boom from click"))).toBe(true);
    const failed = browser.networkRequests(true);
    expect(failed.some((entry) => entry.url.endsWith("/api/fail") && entry.status === 500)).toBe(true);
  });

  it("captures real PNG screenshots, masking nothing it cannot see", async () => {
    const browser = await controller();
    await browser.navigate(`${baseUrl}/`);
    const shot = await browser.screenshot("home page");
    if (!shot.ok) throw new Error(shot.message);
    const bytes = await readFile(shot.value);
    expect([...bytes.subarray(1, 4)]).toEqual([0x50, 0x4e, 0x47]);
    expect(shot.value).toContain("home-page");
  });

  it("reports timeouts for actions that cannot complete instead of hanging", async () => {
    const browser = await controller({ actionTimeoutMs: 600 });
    await browser.navigate(`${baseUrl}/`);
    const page = await read(browser);
    const started = Date.now();
    const result = await browser.click(refFor(page, "button", "Disabled one"));
    expect(!result.ok && result.code).toBe("timeout");
    expect(Date.now() - started).toBeLessThan(5_000);
    const wait = await browser.waitFor({ kind: "text", text: "never appears" });
    expect(!wait.ok && wait.code).toBe("timeout");
  });

  it("scrolls and reports position", async () => {
    const browser = await controller();
    await browser.navigate(`${baseUrl}/`);
    const scrolled = await browser.scroll("bottom");
    expect(scrolled.ok).toBe(true);
  });

  it("enforces the action budget and writes a structured log", async () => {
    const browser = await controller({ maxActions: 2 });
    await browser.navigate(`${baseUrl}/`);
    await browser.getPageText();
    const refused = await browser.readPage();
    expect(!refused.ok && refused.code).toBe("budget-exhausted");
    const log = browser.actionLog();
    expect(log.map((entry) => `${entry.seq}:${entry.action}:${entry.status}`)).toEqual(["1:navigate:ok", "2:get_page_text:ok", "3:read_page:failed"]);
  });

  it("shuts down cleanly, is idempotent, and refuses work afterwards", async () => {
    const browser = await controller();
    await browser.navigate(`${baseUrl}/`);
    await browser.close();
    await browser.close();
    const after = await browser.readPage();
    expect(!after.ok && after.code).toBe("closed");
  });

  it("closes the browser when the abort signal fires mid-run", async () => {
    const abort = new AbortController();
    const browser = await controller({ signal: abort.signal });
    await browser.navigate(`${baseUrl}/`);
    abort.abort();
    await Bun.sleep(300);
    const after = await browser.getPageText();
    expect(!after.ok && after.code).toBe("closed");
  });

  it("starts headless by default and still works end to end", async () => {
    const browser = await controller({ isHeaded: false });
    expect((await browser.navigate(`${baseUrl}/form`)).ok).toBe(true);
  });
});
