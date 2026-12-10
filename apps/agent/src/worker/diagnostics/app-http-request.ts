import type { Tool } from "@repo/agent-core";
import { AppHttpRequestArgsSchema, redactSecrets, type AppHttpRequestArgs } from "@repo/contracts";
import { HTTP_TIMEOUT_MS, MAX_BODY_CHARS, MAX_HEADER_LINES, MAX_REDIRECTS } from "./constants";
import { nextRedirect, resolveSameOrigin } from "./same-origin";

const REDIRECT_STATUS = new Set([301, 302, 303, 307, 308]);
const SEE_OTHER = 303;


function clip(text: string, maxChars: number): string {
  return text.length <= maxChars ? text : `${text.slice(0, maxChars)}\n[cut: ${text.length - maxChars} more characters]`;
}

const LOCATION_HEADER = "location";

function shownHeaderValue(name: string, value: string, baseUrl: string): string {
  if (name !== LOCATION_HEADER) return value;
  const step = nextRedirect(baseUrl, new URL(baseUrl), value);
  return step.kind === "cross-origin" ? `${step.destination} (query and fragment hidden)` : value;
}

function headerLines(headers: Headers, baseUrl: string): string[] {
  const sorted = [...headers.entries()].sort(([left], [right]) => left.localeCompare(right));
  return sorted.slice(0, MAX_HEADER_LINES).map(([name, value]) => `${name}: ${shownHeaderValue(name, value, baseUrl)}`);
}

async function send(url: URL, args: AppHttpRequestArgs): Promise<Response> {
  return fetch(url, {
    method: args.method,
    redirect: "manual",
    signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
    ...(args.body !== undefined ? { body: args.body, headers: { "content-type": args.contentType ?? "application/json" } } : {}),
  });
}

async function follow(baseUrl: string, start: URL, args: AppHttpRequestArgs): Promise<{ response: Response; trail: string[] }> {
  const trail: string[] = [];
  let request = args;
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const response = await send(url, request);
    if (!REDIRECT_STATUS.has(response.status)) return { response, trail };
    const step = nextRedirect(baseUrl, url, response.headers.get("location"));
    if (step.kind !== "follow") {
      trail.push(step.kind === "cross-origin" ? `${response.status} redirect to another origin (${step.destination}) — not followed` : `${response.status} redirect not followed: ${step.reason}`);
      return { response, trail };
    }
    trail.push(`${response.status} → ${step.url.pathname}${step.url.search}`);
    url = step.url;
    if (response.status === SEE_OTHER) request = { method: "GET", path: url.pathname };
  }
  trail.push(`stopped after ${MAX_REDIRECTS} redirects`);
  return { response: await send(url, request), trail };
}

export function createAppHttpRequestTool(baseUrl: string, secrets: readonly string[]): Tool {
  return {
    name: "app_http_request",
    description: "Send an HTTP request to the running app (same origin only) and see the status, headers and body. Redirects to other origins are reported, never followed.",
    args: AppHttpRequestArgsSchema,
    executionMode: "sequential",
    async execute(raw) {
      const args = AppHttpRequestArgsSchema.parse(raw);
      const target = resolveSameOrigin(baseUrl, args.path);
      if (typeof target === "string") return `Error: ${target}`;
      const { response, trail } = await follow(baseUrl, target, args);
      const body = args.method === "HEAD" ? "" : await response.text();
      const text = [`${args.method} ${target.pathname}${target.search} → ${response.status}`, ...trail.map((line) => `redirect: ${line}`), ...headerLines(response.headers, baseUrl), "", clip(body, MAX_BODY_CHARS)].join("\n");
      return redactSecrets(text, secrets);
    },
  };
}
