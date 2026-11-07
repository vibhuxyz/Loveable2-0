import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BrowserController, resolveBrowserMode } from "../src";

const HOLD_MS = 4_000;
const PAGE = `<!doctype html><title>Demo signup</title><main style="font:18px system-ui;max-width:480px;margin:40px auto">
<h1>Join the waitlist</h1><form id="f"><p><label>Email <input name="email" type="email"></label></p>
<p><label>Password <input name="password" type="password"></label></p><button type="submit">Join now</button></form>
<p id="out" role="status"></p><div style="height:1400px"></div><p>Footer reached</p></main>
<script>document.getElementById("f").addEventListener("submit",(e)=>{e.preventDefault();
document.getElementById("out").textContent="Welcome "+e.target.email.value;});</script>`;

function refFor(page: string, role: string, name: string): string {
  const ref = new RegExp(`\\[(\\d+\\.\\d+)\\] ${role} "${name}"`).exec(page)?.[1];
  if (!ref) throw new Error(`No ${role} "${name}" on the page`);
  return ref;
}

async function expectOk<T>(label: string, pending: Promise<{ ok: true; value: T } | { ok: false; message: string }>): Promise<T> {
  const outcome = await pending;
  if (!outcome.ok) throw new Error(`${label} failed: ${outcome.message}`);
  console.log(`ok  ${label}`);
  return outcome.value;
}

const mode = resolveBrowserMode({ env: process.env, platform: process.platform });
console.log(`mode: ${mode.isHeaded ? "HEADED (a window should open)" : "headless"}${mode.note ? ` — ${mode.note}` : ""}`);
const server = Bun.serve({ port: 0, fetch: () => new Response(PAGE, { headers: { "content-type": "text/html" } }) });
const baseUrl = `http://127.0.0.1:${server.port}`;
const screenshotDir = await mkdtemp(join(tmpdir(), "aw-watch-"));
const browser = await BrowserController.open({ allowedOrigins: [baseUrl], screenshotDir, isHeaded: mode.isHeaded, slowMoMs: mode.slowMoMs });
try {
  await expectOk("navigate", browser.navigate(baseUrl));
  const page = await expectOk("read_page", browser.readPage());
  await expectOk("form_input email", browser.formInput(refFor(page, "textbox", "Email"), "test@example.com"));
  await expectOk("form_input password", browser.formInput(refFor(page, "textbox", "Password"), "not-a-real-password"));
  await expectOk("click Join now", browser.click(refFor(page, "button", "Join now")));
  await expectOk("wait_for Welcome", browser.waitFor({ kind: "text", text: "Welcome test@example.com" }));
  await expectOk("scroll bottom", browser.scroll("bottom"));
  const shot = await expectOk("screenshot", browser.screenshot("final"));
  console.log(`screenshot: ${shot}`);
  console.log(`action log: ${browser.actionLog().map((entry) => `${entry.seq}:${entry.action}:${entry.status}`).join(" ")}`);
  if (mode.isHeaded) await Bun.sleep(HOLD_MS);
} finally {
  await browser.close();
  await server.stop(true);
}
