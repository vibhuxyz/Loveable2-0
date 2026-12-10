import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { SENSITIVE_FIELD_SELECTOR } from "@repo/contracts";
import type { Page } from "playwright-core";
import { MAX_SCREENSHOTS } from "./constants";

const LABEL_MAX_CHARS = 30;
const RUN_ID_CHARS = 6;

export class ShotRecorder {
  private count = 0;
  private isDirReady = false;
  private readonly runId = crypto.randomUUID().slice(0, RUN_ID_CHARS);

  constructor(
    private readonly dir: string,
    private readonly page: Page,
  ) {}

  async capture(label: string, timeoutMs: number): Promise<string | undefined> {
    if (this.count >= MAX_SCREENSHOTS) return undefined;
    if (!this.isDirReady) {
      await mkdir(this.dir, { recursive: true });
      this.isDirReady = true;
    }
    this.count += 1;
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, LABEL_MAX_CHARS) || "shot";
    const filePath = join(this.dir, `agent-${this.runId}-${String(this.count).padStart(3, "0")}-${slug}.png`);
    await this.page.screenshot({
      path: filePath,
      timeout: timeoutMs,
      mask: [this.page.locator(SENSITIVE_FIELD_SELECTOR)],
    });
    return filePath;
  }
}
