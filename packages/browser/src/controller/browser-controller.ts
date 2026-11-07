import type { Browser, BrowserContext, Page } from "playwright-core";
import { attachLiveView, cursorScript, WATCH_HOLD_MS } from "../live";
import { launchChromium } from "../session";
import { ActionRunner } from "./action-runner";
import { ShotRecorder } from "./capture-shot";
import { ACTION_TIMEOUT_MS, DEFAULT_VIEWPORT, MAX_ACTIONS, MAX_PAGE_TEXT_CHARS, MAX_TYPED_CHARS, SNAPSHOT_LIMITS } from "./constants";
import { afterInteraction, fillLocator, focusedFieldInfo, isSensitiveFieldInfo, readFieldInfo, resolveRef } from "./element-actions";
import { ControllerError } from "./errors";
import { formatSnapshot } from "./format-snapshot";
import { installNetworkGuard, type NetworkGuard } from "./network-guard";
import { NAVIGATION_DEADLINE_MS, navigateWithRetry } from "./navigate";
import { normalizeOrigins } from "./origin-policy";
import { parseSnapshot } from "./parse-snapshot";
import { trackPageEvents, type PageEvents } from "./page-events";
import { describeValue, redactUrl } from "./redact";
import { classifyFailure } from "./run-action";
import { scrollPage } from "./scroll";
import { invokeScript, SNAPSHOT_SCRIPT } from "./snapshot-script";
import type { ActionRecord, ActionReport, ConsoleEntry, ControllerOptions, NetworkEntry, Outcome, ScrollDirection, ScrollState, WaitCondition } from "./types";
import { waitForCondition } from "./wait-condition";

interface Parts {
  readonly browser: Browser;
  readonly context: BrowserContext;
  readonly page: Page;
  readonly events: PageEvents;
  readonly guard: NetworkGuard;
  readonly stopLive: () => Promise<void>;
}

export class BrowserController {
  private generation = 1;
  private isClosed = false;
  private readonly runner: ActionRunner;
  private readonly allowed: ReadonlySet<string>;
  private readonly shots: ShotRecorder;
  private readonly timeoutMs: number;

  private constructor(private readonly parts: Parts, options: ControllerOptions) {
    this.allowed = normalizeOrigins(options.allowedOrigins);
    this.shots = new ShotRecorder(options.screenshotDir, parts.page);
    this.timeoutMs = options.actionTimeoutMs ?? ACTION_TIMEOUT_MS;
    this.runner = new ActionRunner({
      page: parts.page,
      events: parts.events,
      guard: parts.guard,
      maxActions: options.maxActions ?? MAX_ACTIONS,
      observeDeadlineMs: this.timeoutMs * 2,
      ...(options.onActivity ? { onActivity: options.onActivity } : {}),
    });
    parts.page.on("framenavigated", (frame) => {
      if (frame === parts.page.mainFrame()) this.generation += 1;
    });
    options.signal?.addEventListener("abort", () => void this.close(), { once: true });
  }

  static async open(options: ControllerOptions): Promise<BrowserController> {
    const browser = await launchChromium({ isHeaded: options.isHeaded ?? false, slowMoMs: options.slowMoMs ?? 0 });
    try {
      const context = await browser.newContext({ viewport: options.viewport ?? DEFAULT_VIEWPORT });
      const guard = await installNetworkGuard(context, normalizeOrigins(options.allowedOrigins));
      await context.addInitScript(cursorScript(WATCH_HOLD_MS));
      const page = await context.newPage();
      const live = options.live ? await attachLiveView(page, options.live.onFrame) : undefined;
      if (live && !live.ok) options.live?.onError?.(live.reason);
      const stopLive = live?.ok ? live.stop : async () => undefined;
      return new BrowserController({ browser, context, page, events: trackPageEvents(page), guard, stopLive }, options);
    } catch (error) {
      await browser.close();
      throw error;
    }
  }

  navigate(url: string): Promise<Outcome<ActionReport>> {
    return this.act("navigate", redactUrl(url), NAVIGATION_DEADLINE_MS, async () => navigateWithRetry(this.parts.page, url, this.allowed));
  }

  readPage(): Promise<Outcome<string>> {
    return this.observe("read_page", "", async () => {
      const raw = await this.parts.page.evaluate(invokeScript(SNAPSHOT_SCRIPT, { ...SNAPSHOT_LIMITS, generation: this.generation }));
      return formatSnapshot(parseSnapshot(raw), this.parts.page.url(), this.generation);
    });
  }

  getPageText(): Promise<Outcome<string>> {
    return this.observe("get_page_text", "", async () => {
      const text = await this.parts.page.evaluate("document.body ? document.body.innerText : ''");
      const flat = String(text).replace(/\n{3,}/g, "\n\n").trim();
      return flat.length > MAX_PAGE_TEXT_CHARS ? `${flat.slice(0, MAX_PAGE_TEXT_CHARS)}\n(+${flat.length - MAX_PAGE_TEXT_CHARS} more characters)` : flat;
    });
  }

  screenshot(label: string): Promise<Outcome<string>> {
    return this.observe("screenshot", label, async () => {
      const filePath = await this.shots.capture(label, this.timeoutMs);
      if (!filePath) throw new ControllerError("budget-exhausted", "Screenshot limit reached for this session");
      return filePath;
    });
  }

  click(ref: string): Promise<Outcome<ActionReport>> {
    return this.act("click", ref, this.timeoutMs * 3, async (shots) => {
      const locator = await resolveRef(this.parts.page, this.generation, ref);
      await this.addShot(shots, "before-click");
      await locator.click({ timeout: this.timeoutMs });
      await afterInteraction(this.parts.page);
      await this.addShot(shots, "after-click");
      return `Clicked [${ref}]`;
    });
  }

  clickCoordinates(x: number, y: number): Promise<Outcome<ActionReport>> {
    return this.act("click_coordinates", `${x},${y}`, this.timeoutMs * 3, async (shots) => {
      const viewport = this.parts.page.viewportSize();
      if (!viewport || x < 0 || y < 0 || x > viewport.width || y > viewport.height) {
        throw new ControllerError("failed", `(${x}, ${y}) is outside the ${viewport?.width}x${viewport?.height} viewport`);
      }
      await this.addShot(shots, "before-click");
      await this.parts.page.mouse.click(x, y);
      await afterInteraction(this.parts.page);
      await this.addShot(shots, "after-click");
      return `Clicked at (${x}, ${y})`;
    });
  }

  type(text: string): Promise<Outcome<ActionReport>> {
    return this.act("type", `${text.length} chars`, this.timeoutMs * 3, async () => {
      if (text.length > MAX_TYPED_CHARS) throw new ControllerError("failed", `Text is longer than ${MAX_TYPED_CHARS} characters`);
      const field = await focusedFieldInfo(this.parts.page);
      if (!field) throw new ControllerError("failed", "No element is focused. Click a field first, or use browser_form_input.");
      await this.parts.page.keyboard.type(text);
      return `Typed ${text.length} character(s) into the focused ${isSensitiveFieldInfo(field) ? "sensitive " : ""}field`;
    });
  }

  formInput(ref: string, value: string): Promise<Outcome<ActionReport>> {
    return this.act("form_input", ref, this.timeoutMs * 3, async (shots) => {
      const locator = await resolveRef(this.parts.page, this.generation, ref);
      const info = await readFieldInfo(this.parts.page, ref);
      await fillLocator(locator, info, value, this.timeoutMs);
      await this.addShot(shots, "after-input");
      return `Set [${ref}] to ${describeValue(value, isSensitiveFieldInfo(info))}`;
    });
  }

  scroll(direction: ScrollDirection, amount?: number): Promise<Outcome<ScrollState>> {
    return this.observe("scroll", direction, () => scrollPage(this.parts.page, direction, amount));
  }

  waitFor(condition: WaitCondition): Promise<Outcome<ActionReport>> {
    return this.act("wait_for", condition.kind, this.timeoutMs * 3, () => waitForCondition(this.parts.page, condition, this.timeoutMs));
  }

  consoleMessages(errorsOnly: boolean): readonly ConsoleEntry[] {
    return this.parts.events.consoleEntries({ errorsOnly });
  }

  networkRequests(failedOnly: boolean): readonly NetworkEntry[] {
    return this.parts.events.networkEntries({ failedOnly });
  }

  currentUrl(): string {
    return redactUrl(this.parts.page.url());
  }

  actionLog(): readonly ActionRecord[] {
    return this.runner.entries();
  }

  blockedRequests(): readonly string[] {
    return this.parts.guard.blockedRequests();
  }

  async close(): Promise<void> {
    if (this.isClosed) return;
    this.isClosed = true;
    this.runner.markClosed();
    try {
      await this.parts.stopLive();
    } catch (error) {
      if (!classifyFailure(error).message.includes("closed")) throw error;
    } finally {
      await this.parts.browser.close();
    }
  }

  private act(action: string, target: string, deadlineMs: number, work: (shots: string[]) => Promise<string>): Promise<Outcome<ActionReport>> {
    return this.runner.act(action, target, deadlineMs, work);
  }

  private observe<T>(action: string, target: string, work: () => Promise<T>): Promise<Outcome<T>> {
    return this.runner.observe(action, target, work);
  }

  private addShot(shots: string[], label: string): Promise<void> {
    return this.shots.capture(label, this.timeoutMs).then((filePath) => void (filePath && shots.push(filePath)));
  }
}
