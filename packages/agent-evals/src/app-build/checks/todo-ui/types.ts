import type { Browser } from "playwright-core";
import type { ServerErrorLog } from "../support";

export interface UiContext {
  readonly browser: Browser;
  readonly baseUrl: string;
  readonly runLabel: string;
  readonly serverErrors: ServerErrorLog;
}
