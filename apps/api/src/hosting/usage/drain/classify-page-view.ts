import type { DrainLog } from "./schema";
import type { SkipReason } from "./types";

const MIN_OK_STATUS = 200;
const MIN_ERROR_STATUS = 400;
const NON_PAGE_PREFIXES = ["/api/", "/_next/", "/_vercel/", "/assets/"] as const;
const FILE_EXTENSION = /\.[a-z0-9]{1,8}$/i;
const HTML_EXTENSION = /\.html?$/i;
const BOT_USER_AGENT = /bot|crawl|spider|slurp|headless|lighthouse|uptime|monitor|curl|wget|python-requests/i;

function pathname(path: string): string {
  return path.split(/[?#]/, 1)[0] ?? path;
}

function isPagePath(path: string): boolean {
  const clean = pathname(path);
  if (NON_PAGE_PREFIXES.some((prefix) => clean.startsWith(prefix))) return false;
  return !FILE_EXTENSION.test(clean) || HTML_EXTENSION.test(clean);
}

function isErrorStatus(statusCode: number | undefined): boolean {
  if (statusCode === undefined) return false;
  return statusCode < MIN_OK_STATUS || statusCode >= MIN_ERROR_STATUS;
}

export function pageViewSkipReason(log: DrainLog): SkipReason | null {
  const { proxy } = log;
  if (!proxy) return "no-request";
  if (log.environment !== undefined && log.environment !== "production") return "not-production";
  if (proxy.method.toUpperCase() !== "GET") return "not-get";
  if (isErrorStatus(proxy.statusCode)) return "error-status";
  if (!isPagePath(proxy.path ?? "/")) return "asset-or-api";
  if (BOT_USER_AGENT.test(proxy.userAgent?.[0] ?? "")) return "bot";
  return null;
}
