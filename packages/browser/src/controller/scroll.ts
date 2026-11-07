import type { Page } from "playwright-core";
import { z } from "zod";
import { DEFAULT_SCROLL_PX, MAX_SCROLL_PX } from "./constants";
import { invokeScript } from "./snapshot-script";
import type { ScrollDirection, ScrollState } from "./types";

const ScrollStateSchema = z.object({ scrollY: z.number(), maxScrollY: z.number() });

const SCROLL_SCRIPT = `({ mode, delta }) => {
  const root = document.scrollingElement || document.documentElement;
  const max = Math.max(0, root.scrollHeight - window.innerHeight);
  const target = mode === "top" ? 0 : mode === "bottom" ? max : root.scrollTop + delta;
  window.scrollTo({ top: Math.max(0, Math.min(max, target)), behavior: "instant" });
  return { scrollY: Math.round(root.scrollTop), maxScrollY: Math.round(max) };
}`;

export function boundedScrollAmount(amount: number | undefined): number {
  if (amount === undefined || !Number.isFinite(amount)) return DEFAULT_SCROLL_PX;
  return Math.min(MAX_SCROLL_PX, Math.max(1, Math.floor(Math.abs(amount))));
}

export async function scrollPage(page: Page, direction: ScrollDirection, amount: number | undefined): Promise<ScrollState> {
  const pixels = boundedScrollAmount(amount);
  const delta = direction === "up" ? -pixels : pixels;
  return ScrollStateSchema.parse(await page.evaluate(invokeScript(SCROLL_SCRIPT, { mode: direction, delta })));
}
