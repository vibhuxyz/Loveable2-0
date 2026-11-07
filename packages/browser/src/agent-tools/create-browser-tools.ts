import type { BrowserController, WaitCondition } from "../controller";
import type { Tool } from "@repo/agent-core";
import type { z } from "zod";
import { formatAction, formatConsole, formatNetwork, formatScreenshot, formatText, wrapBrowserResult } from "./format-result";
import {
  clickArgs,
  clickCoordinatesArgs,
  consoleArgs,
  formInputArgs,
  navigateArgs,
  networkArgs,
  noArgs,
  screenshotArgs,
  scrollArgs,
  typeArgs,
  waitForArgs,
} from "./tool-schemas";

function define<S extends z.ZodType>(name: string, description: string, args: S, run: (parsed: z.output<S>) => Promise<string> | string): Tool {
  return { name, description, args, executionMode: "sequential", execute: async (raw) => run(args.parse(raw)) };
}

function toCondition(args: z.output<typeof waitForArgs>): WaitCondition {
  const value = args.value ?? "";
  switch (args.condition) {
    case "text":
      return { kind: "text", text: value };
    case "text_gone":
      return { kind: "text-gone", text: value };
    case "url_contains":
      return { kind: "url-contains", fragment: value };
    case "network_idle":
      return { kind: "network-idle" };
    default: {
      const unreachable: never = args.condition;
      return unreachable;
    }
  }
}

export function createBrowserTools(browser: BrowserController): Tool[] {
  return [
    define("browser_navigate", "Open a URL of the app under test in the browser. Other origins are refused.", navigateArgs, async ({ url }) => formatAction(await browser.navigate(url))),
    define("browser_read_page", "List the page's interactive elements with roles, names and references. References expire when the page changes.", noArgs, async () => formatText(await browser.readPage())),
    define("browser_get_page_text", "Read the visible text of the page.", noArgs, async () => formatText(await browser.getPageText())),
    define("browser_screenshot", "Save a screenshot of the page to the session report folder.", screenshotArgs, async ({ label }) => formatScreenshot(await browser.screenshot(label))),
    define("browser_click", "Click an element by its reference from browser_read_page.", clickArgs, async ({ ref }) => formatAction(await browser.click(ref))),
    define("browser_click_coordinates", "Click at viewport coordinates. Use only when no element reference works.", clickCoordinatesArgs, async ({ x, y }) => formatAction(await browser.clickCoordinates(x, y))),
    define("browser_type", "Type text into the currently focused element. Click a field first.", typeArgs, async ({ text }) => formatAction(await browser.type(text))),
    define("browser_form_input", "Set a form field, select or checkbox by its reference. Use safe test data only.", formInputArgs, async ({ ref, value }) => formatAction(await browser.formInput(ref, value))),
    define("browser_scroll", "Scroll the page up, down, to the top or to the bottom.", scrollArgs, async ({ direction, amount }) => {
      const outcome = await browser.scroll(direction, amount);
      return formatText(outcome.ok ? { ok: true, value: `Scrolled to ${outcome.value.scrollY} of ${outcome.value.maxScrollY} pixels` } : outcome);
    }),
    define("browser_wait_for", "Wait until text appears or disappears, the URL contains a fragment, or the network is idle.", waitForArgs, async (args) => formatAction(await browser.waitFor(toCondition(args)))),
    define("browser_console", "Read console messages and uncaught page errors seen so far.", consoleArgs, ({ errorsOnly }) => formatConsole(browser.consoleMessages(errorsOnly))),
    define("browser_network", "Read network requests seen so far; failed ones by default.", networkArgs, ({ failedOnly }) => formatNetwork(browser.networkRequests(failedOnly))),
    define("browser_current_url", "Return the current page URL.", noArgs, () => wrapBrowserResult(browser.currentUrl())),
  ];
}
