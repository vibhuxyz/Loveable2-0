import type { FeatureProgress, FeatureSideStatus, FeatureStatus, TaskStatus, TaskType } from "@repo/contracts";
import { ACCOUNT_ID, AUTH_ID, FINISH_ID, FOUNDATION_ID, PAGES_ID } from "./constants";
import { featureLabel } from "./feature-label";

export interface ProgressTask {
  readonly type: TaskType;
  readonly status: TaskStatus;
  readonly title: string;
  readonly owns: readonly string[];
  readonly featureId?: string | undefined;
}

export type FeatureSide = "backend" | "frontend" | "check" | "other";

const BACKEND_TYPES: ReadonlySet<TaskType> = new Set(["schema", "migration", "seed", "api", "auth", "payment", "contract", "security", "deploy", "admin", "media"]);
const FRONTEND_TYPES: ReadonlySet<TaskType> = new Set(["page", "component", "layout", "typography", "theme", "design-system", "app-shell", "responsive", "seo"]);
const CHECK_TYPES: ReadonlySet<TaskType> = new Set(["feature-check", "visual-verification", "testing"]);
const SLICE_RANK: ReadonlyMap<string, number> = new Map([[FOUNDATION_ID, 0], [AUTH_ID, 1], [ACCOUNT_ID, 3], [PAGES_ID, 4], [FINISH_ID, 5]]);
const ENTITY_RANK = 2;
const CHECK_TITLE_PREFIX = "Check feature: ";
const PAGE_FILE = /^src\/app\/(?:(.+)\/)?page\.tsx$/;

export function sideOf(type: TaskType): FeatureSide {
  if (BACKEND_TYPES.has(type)) return "backend";
  if (FRONTEND_TYPES.has(type)) return "frontend";
  return CHECK_TYPES.has(type) ? "check" : "other";
}

function sideStatus(statuses: readonly TaskStatus[]): FeatureSideStatus {
  if (statuses.length === 0) return "none";
  if (statuses.some((status) => status === "failed" || status === "blocked")) return "failed";
  if (statuses.every((status) => status === "done")) return "ready";
  return statuses.some((status) => status === "running" || status === "done") ? "building" : "queued";
}

function featureStatus(statuses: readonly TaskStatus[]): FeatureStatus {
  if (statuses.some((status) => status === "failed" || status === "blocked")) return "failed";
  if (statuses.every((status) => status === "done")) return "completed";
  return statuses.some((status) => status === "running" || status === "done") ? "in-progress" : "queued";
}

function labelFor(featureId: string, tasks: readonly ProgressTask[]): string {
  const check = tasks.find((task) => task.type === "feature-check" && task.title.startsWith(CHECK_TITLE_PREFIX));
  return check ? check.title.slice(CHECK_TITLE_PREFIX.length) : featureLabel(featureId);
}

function pageRoute(owned: string): string[] {
  const match = PAGE_FILE.exec(owned);
  return match ? [`/${match[1] ?? ""}`] : [];
}

function routeFor(tasks: readonly ProgressTask[]): string | undefined {
  const routes = tasks
    .filter((task) => task.type === "page")
    .flatMap((task) => task.owns.flatMap(pageRoute))
    .filter((route) => !route.includes("["));
  return [...routes].sort((left, right) => left.length - right.length || left.localeCompare(right))[0];
}

function summarize(featureId: string, tasks: readonly ProgressTask[]): FeatureProgress {
  const statusesOn = (side: FeatureSide) => tasks.filter((task) => sideOf(task.type) === side).map((task) => task.status);
  const route = routeFor(tasks);
  return {
    id: featureId,
    label: labelFor(featureId, tasks),
    status: featureStatus(tasks.map((task) => task.status)),
    backend: sideStatus(statusesOn("backend")),
    frontend: sideStatus(statusesOn("frontend")),
    check: sideStatus(statusesOn("check")),
    ...(route ? { route } : {}),
  };
}

export function summarizeFeatureProgress(tasks: readonly ProgressTask[]): FeatureProgress[] {
  const byFeature = new Map<string, ProgressTask[]>();
  tasks.forEach((task) => {
    if (!task.featureId) return;
    byFeature.set(task.featureId, [...(byFeature.get(task.featureId) ?? []), task]);
  });
  const firstSeen = [...byFeature.keys()];
  const rank = (id: string) => SLICE_RANK.get(id) ?? ENTITY_RANK;
  return firstSeen
    .sort((left, right) => rank(left) - rank(right) || firstSeen.indexOf(left) - firstSeen.indexOf(right))
    .map((featureId) => summarize(featureId, byFeature.get(featureId) ?? []));
}
