import { chromium, type Browser } from "playwright-core";

export type BrowserRun<T> = { readonly kind: "ran"; readonly value: T } | { readonly kind: "unavailable"; readonly reason: string };

async function launch(): Promise<Browser | string> {
  try {
    return await chromium.launch({ headless: true });
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    return `Chromium could not start: ${error.message.split("\n")[0] ?? error.message}`;
  }
}

export async function withBrowser<T>(run: (browser: Browser) => Promise<T>): Promise<BrowserRun<T>> {
  const browser = await launch();
  if (typeof browser === "string") return { kind: "unavailable", reason: browser };
  try {
    return { kind: "ran", value: await run(browser) };
  } finally {
    await browser.close();
  }
}
