import { VIEWPORTS, type Viewport } from "../findings";
import { selectCheckRoutes, type SkippedRoute } from "../routes";
import { classifyChange, isCopyOnlyChange, viewportsForRisk, type ChangeRisk, type ChangeScope } from "./classify-change";
import type { BrowserRecheck } from "./types";

const SMOKE_ROUTE = "/";
const SMOKE_VIEWPORT_NAME = "desktop";

export interface CheckPlan {
  readonly routes: readonly string[];
  readonly skipped: readonly SkippedRoute[];
  readonly risk: Exclude<ChangeRisk, "none">;
  readonly viewports: readonly Viewport[];
  readonly smokeReason?: string;
}

export interface PlanInput {
  readonly pageFiles: readonly string[];
  readonly scope?: ChangeScope;
  readonly recheck?: BrowserRecheck;
}

function smokeReasonFor(scope: ChangeScope | undefined, risk: ChangeRisk, scoped: boolean): string {
  if (risk === "none") {
    return scope && isCopyOnlyChange(scope) ? "This prompt only changed words, so only the home page was opened to confirm the app still runs" : "This prompt changed no page or UI file, so only the home page was opened to confirm the app still runs";
  }
  return scoped ? "This prompt didn't change a page to open, so only the home page was opened to confirm the app still runs" : "Only the home page was opened";
}

function smokePlan(pageFiles: readonly string[], reason: string): CheckPlan | undefined {
  const { routes } = selectCheckRoutes(pageFiles, undefined);
  const route = routes.includes(SMOKE_ROUTE) ? SMOKE_ROUTE : routes[0];
  if (route === undefined) return undefined;
  const viewports = VIEWPORTS.filter((viewport) => viewport.name === SMOKE_VIEWPORT_NAME);
  return { routes: [route], skipped: [], risk: "functional", viewports, smokeReason: reason };
}

export function planCheck(input: PlanInput): CheckPlan | undefined {
  if (input.recheck) {
    const wanted = new Set(input.recheck.viewports);
    const viewports = VIEWPORTS.filter((viewport) => wanted.has(viewport.name));
    return { routes: input.recheck.routes, skipped: [], risk: "visual", viewports };
  }
  const risk = input.scope ? classifyChange(input.scope) : "page";
  if (risk === "none") return smokePlan(input.pageFiles, smokeReasonFor(input.scope, risk, true));
  const { routes, skipped, scoped } = selectCheckRoutes(input.pageFiles, input.scope?.changedPaths);
  if (routes.length === 0) return smokePlan(input.pageFiles, smokeReasonFor(input.scope, risk, scoped));
  return { routes, skipped, risk, viewports: viewportsForRisk(risk) };
}
