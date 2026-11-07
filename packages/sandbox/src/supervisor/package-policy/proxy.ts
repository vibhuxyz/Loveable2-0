import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { PackagePolicy, parseRegistryRequest, rewriteTarballUrls } from "./policy";

const DEFAULT_UPSTREAM = "https://registry.npmjs.org";
const FORBIDDEN = 403;
const BAD_GATEWAY = 502;
const FORWARDED_REQUEST_HEADERS = ["accept", "accept-encoding"] as const;

export interface PackageProxyOptions {
  readonly allowedPackages: readonly string[];
  readonly upstreamUrl?: string;
  readonly onDecision?: (decision: { readonly allowed: boolean; readonly name: string; readonly reason: string }) => void;
}

export interface PackageProxy {
  readonly url: string;
  stop: () => Promise<void>;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json", "content-length": Buffer.byteLength(text) });
  res.end(text);
}

function denied(res: ServerResponse, name: string): void {
  sendJson(res, FORBIDDEN, { error: `Package policy: ${name} is not an approved dependency (deps.allow.json) and is not required by one` });
}

function upstreamHeaders(req: IncomingMessage): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const key of FORWARDED_REQUEST_HEADERS) {
    const value = req.headers[key];
    if (typeof value === "string" && key !== "accept-encoding") headers[key] = value;
  }
  return headers;
}

async function relayPackument(res: ServerResponse, upstream: string, name: string, proxyBase: string, policy: PackagePolicy, req: IncomingMessage): Promise<void> {
  const response = await fetch(`${upstream}/${name.replace("/", "%2f")}`, { headers: upstreamHeaders(req) });
  if (!response.ok) {
    sendJson(res, response.status, { error: `upstream registry answered ${response.status}` });
    return;
  }
  const packument: unknown = await response.json();
  policy.learnDependencies(packument);
  sendJson(res, 200, rewriteTarballUrls(packument, upstream, proxyBase));
}

async function relayTarball(res: ServerResponse, upstream: string, name: string, file: string): Promise<void> {
  const response = await fetch(`${upstream}/${name}/-/${file}`);
  if (!response.ok || !response.body) {
    sendJson(res, response.ok ? BAD_GATEWAY : response.status, { error: `upstream registry answered ${response.status}` });
    return;
  }
  res.writeHead(200, { "content-type": "application/octet-stream" });
  res.end(Buffer.from(await response.arrayBuffer()));
}

export async function startPackageProxy(options: PackageProxyOptions): Promise<PackageProxy> {
  const policy = new PackagePolicy(options.allowedPackages);
  const upstream = options.upstreamUrl ?? DEFAULT_UPSTREAM;
  let proxyBase = "";
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://proxy.local");
    const request = parseRegistryRequest(req.method ?? "GET", url.pathname);
    try {
      if (request.kind === "ping") return sendJson(res, 200, {});
      if (request.kind === "audit") return sendJson(res, 200, {});
      if (request.kind === "unsupported") return sendJson(res, FORBIDDEN, { error: "Package policy: this registry request is not supported" });
      const allowed = policy.isAllowed(request.name);
      options.onDecision?.({ allowed, name: request.name, reason: request.kind });
      if (!allowed) return denied(res, request.name);
      if (request.kind === "packument") return await relayPackument(res, upstream, request.name, proxyBase, policy, req);
      return await relayTarball(res, upstream, request.name, request.file);
    } catch (error) {
      sendJson(res, BAD_GATEWAY, { error: error instanceof Error ? error.message : String(error) });
    }
  });
  await new Promise<void>((resolveListen) => server.listen(0, "127.0.0.1", () => resolveListen()));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  proxyBase = `http://127.0.0.1:${port}`;
  return { url: proxyBase, stop: () => new Promise<void>((resolveStop) => server.close(() => resolveStop())) };
}
