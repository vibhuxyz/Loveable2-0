import type { Locator, Page } from "playwright-core";
import { z } from "zod";
import { POST_INTERACTION_GRACE_MS, REF_ATTRIBUTE, SETTLE_TIMEOUT_MS } from "./constants";
import { ControllerError } from "./errors";
import { normalizeRef, parseRef } from "./refs";
import { isSensitiveField } from "./redact";

const CHECKED_VALUES = new Set(["true", "checked", "on", "yes", "1"]);
const SETTLE_ERROR_NAMES = new Set(["TimeoutError"]);

const FieldInfoSchema = z.object({ tag: z.string(), inputType: z.string(), name: z.string(), label: z.string() });

export type FieldInfo = z.infer<typeof FieldInfoSchema>;

const FIELD_INFO_SCRIPT = `(el) => !el ? null : ({
  tag: el.tagName.toLowerCase(),
  inputType: (el.getAttribute("type") || "").toLowerCase(),
  name: el.getAttribute("name") || el.getAttribute("autocomplete") || "",
  label: el.getAttribute("aria-label") || (el.labels && el.labels[0] ? el.labels[0].textContent : "") || el.getAttribute("placeholder") || "",
})`;

export async function resolveRef(page: Page, currentGeneration: number, rawRef: string): Promise<Locator> {
  const ref = normalizeRef(rawRef);
  const parsed = parseRef(ref);
  if (!parsed.ok) {
    throw new ControllerError("invalid-ref", `"${rawRef}" is not an element reference. Call browser_read_page and use a ref like [${currentGeneration}.1].`);
  }
  if (parsed.generation !== currentGeneration) {
    throw new ControllerError("stale-ref", `Reference [${ref}] is from an earlier page state (current state is ${currentGeneration}). Call browser_read_page for fresh references.`);
  }
  const locator = page.locator(`[${REF_ATTRIBUTE}="${ref}"]`);
  if ((await locator.count()) === 0) {
    throw new ControllerError("stale-ref", `Reference [${ref}] is no longer in the page. Call browser_read_page for fresh references.`);
  }
  return locator.first();
}

export async function readFieldInfo(page: Page, rawRef: string): Promise<FieldInfo> {
  const ref = normalizeRef(rawRef);
  return FieldInfoSchema.parse(await page.evaluate(`(${FIELD_INFO_SCRIPT})(document.querySelector('[${REF_ATTRIBUTE}="${ref}"]'))`));
}

export function isSensitiveFieldInfo(info: FieldInfo): boolean {
  return isSensitiveField({ inputType: info.inputType, name: info.name, label: info.label });
}

export async function fillLocator(locator: Locator, info: FieldInfo, value: string, timeoutMs: number): Promise<void> {
  if (info.tag === "select") {
    await locator.selectOption(value, { timeout: timeoutMs });
    return;
  }
  if (info.inputType === "checkbox" || info.inputType === "radio") {
    await locator.setChecked(CHECKED_VALUES.has(value.trim().toLowerCase()), { timeout: timeoutMs });
    return;
  }
  await locator.fill(value, { timeout: timeoutMs });
}

export async function settle(page: Page, timeoutMs: number): Promise<void> {
  try {
    await page.waitForLoadState("load", { timeout: timeoutMs });
  } catch (error) {
    if (!(error instanceof Error) || !SETTLE_ERROR_NAMES.has(error.name)) throw error;
  }
}

export async function afterInteraction(page: Page): Promise<void> {
  await settle(page, SETTLE_TIMEOUT_MS);
  await page.waitForTimeout(POST_INTERACTION_GRACE_MS);
}

export async function focusedFieldInfo(page: Page): Promise<FieldInfo | undefined> {
  const raw = await page.evaluate(
    `(${FIELD_INFO_SCRIPT})(document.activeElement && document.activeElement !== document.body ? document.activeElement : null)`,
  );
  return raw === null ? undefined : FieldInfoSchema.parse(raw);
}
