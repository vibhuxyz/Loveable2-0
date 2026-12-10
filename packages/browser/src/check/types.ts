import type { ExploreReport } from "../explore";
import type { LiveViewOptions } from "../live";
import type { SkippedRoute } from "../routes";
import type { BrowserSession } from "../session";
import type { ChangeRisk, ChangeScope } from "./classify-change";

export type BrowserSkipCause = "no-pages" | "browser-unavailable";

export type BrowserCheckResult =
  | {
      readonly status: "checked";
      readonly report: ExploreReport;
      readonly skippedRoutes: readonly SkippedRoute[];
      readonly risk: ChangeRisk;
      readonly viewports: readonly string[];
      readonly serverErrors: string;
      readonly smokeReason?: string;
    }
  | { readonly status: "skipped"; readonly reason: string; readonly cause: BrowserSkipCause }
  | { readonly status: "app-failed"; readonly reason: string };

export interface BrowserLiveView extends LiveViewOptions {
  readonly onActivity: (label: string) => void;
}

export interface BrowserRecheck {
  readonly routes: readonly string[];
  readonly viewports: readonly string[];
}

export interface BrowserCheckOptions {
  readonly workspaceDir: string;
  readonly outputDir: string;
  readonly launchSession?: () => Promise<BrowserSession>;
  readonly live?: BrowserLiveView;
  readonly scope?: ChangeScope;
  readonly recheck?: BrowserRecheck;
  readonly appEnv?: Readonly<Record<string, string>>;
}
