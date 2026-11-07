import { attachLiveView, type LiveViewOptions } from "../live";
import { launchChromium } from "./launch-chromium";
import { PlaywrightPage } from "./playwright-page";
import type { BrowserSession } from "./types";

export interface SessionOptions {
  readonly live?: LiveViewOptions;
  readonly reducedMotion?: "reduce" | "no-preference";
  readonly isHeaded?: boolean;
}

export async function launchPlaywrightSession(options: SessionOptions = {}): Promise<BrowserSession> {
  const { live, reducedMotion, isHeaded } = options;
  const browser = await launchChromium(isHeaded === undefined ? {} : { isHeaded });
  return {
    async openPage(viewport) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        ...(reducedMotion ? { reducedMotion } : {}),
      });
      const page = await context.newPage();
      const wrapped = new PlaywrightPage(page);
      if (!live) return wrapped;
      const attached = await attachLiveView(page, live.onFrame);
      if (attached.ok) wrapped.armWatch(attached.holdMs, attached.stop, live.onFrame);
      else live.onError?.(attached.reason);
      return wrapped;
    },
    close: () => browser.close(),
  };
}
