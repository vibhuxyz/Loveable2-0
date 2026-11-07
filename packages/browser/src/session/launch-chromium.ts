import { chromium, type Browser } from "playwright-core";
import { BrowserUnavailableError } from "./types";

const INSTALL_HINT = "Run `bun run --cwd packages/browser install-browser` to download Chromium.";

export interface LaunchOptions {
  readonly isHeaded?: boolean;
  readonly slowMoMs?: number;
}

export async function launchChromium(options: LaunchOptions = {}): Promise<Browser> {
  const { isHeaded = false, slowMoMs = 0 } = options;
  try {
    return await chromium.launch({ headless: !isHeaded, ...(slowMoMs > 0 ? { slowMo: slowMoMs } : {}) });
  } catch (error) {
    const reason = error instanceof Error ? error.message.split("\n")[0] : String(error);
    throw new BrowserUnavailableError(`Cannot launch Chromium: ${reason}. ${INSTALL_HINT}`);
  }
}
