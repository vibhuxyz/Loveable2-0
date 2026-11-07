const WEB_PROTOCOLS = new Set(["http:", "https:"]);
const PASSIVE_PROTOCOLS = new Set(["data:", "blob:", "about:"]);
const INTERNAL_SUFFIXES = [".localhost", ".local", ".internal", ".lan", ".home.arpa"] as const;
const IPV4_PATTERN = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const IPV4_MAPPED_PATTERN = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i;
const LINK_LOCAL_OCTET = 169;
const PRIVATE_172_MIN = 16;
const PRIVATE_172_MAX = 31;

export type RequestVerdict = { readonly allow: true } | { readonly allow: false; readonly reason: string };

function isInternalIpv4(host: string): boolean {
  const match = IPV4_PATTERN.exec(host);
  if (!match) return false;
  const first = Number(match[1]);
  const second = Number(match[2]);
  if (first === 0 || first === 10 || first === 127) return true;
  if (first === LINK_LOCAL_OCTET && second === 254) return true;
  if (first === 192 && second === 168) return true;
  return first === 172 && second >= PRIVATE_172_MIN && second <= PRIVATE_172_MAX;
}

export function isInternalHost(rawHostname: string): boolean {
  const host = rawHostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host === "::1" || host === "::") return true;
  if (INTERNAL_SUFFIXES.some((suffix) => host.endsWith(suffix))) return true;
  if (/^f[cd][0-9a-f]{2}:/.test(host) || /^fe[89ab][0-9a-f]:/.test(host)) return true;
  const mapped = IPV4_MAPPED_PATTERN.exec(host)?.[1];
  if (mapped !== undefined) return isInternalIpv4(mapped);
  return isInternalIpv4(host);
}

function parseUrl(rawUrl: string): URL | undefined {
  try {
    return new URL(rawUrl);
  } catch (error) {
    if (error instanceof TypeError) return undefined;
    throw error;
  }
}

export function normalizeOrigins(origins: readonly string[]): ReadonlySet<string> {
  return new Set(origins.flatMap((origin) => parseUrl(origin)?.origin ?? []));
}

export function checkNavigation(rawUrl: string, allowed: ReadonlySet<string>): RequestVerdict {
  const url = parseUrl(rawUrl);
  if (!url) return { allow: false, reason: `"${rawUrl}" is not a valid absolute URL` };
  if (!WEB_PROTOCOLS.has(url.protocol)) return { allow: false, reason: `${url.protocol} URLs are not allowed` };
  if (!allowed.has(url.origin)) return { allow: false, reason: `${url.origin} is not an authorized origin` };
  return { allow: true };
}

export function checkSubresource(rawUrl: string, allowed: ReadonlySet<string>): RequestVerdict {
  const url = parseUrl(rawUrl);
  if (!url) return { allow: false, reason: `"${rawUrl}" is not a valid URL` };
  if (PASSIVE_PROTOCOLS.has(url.protocol)) return { allow: true };
  if (!WEB_PROTOCOLS.has(url.protocol)) return { allow: false, reason: `${url.protocol} URLs are not allowed` };
  if (allowed.has(url.origin)) return { allow: true };
  if (isInternalHost(url.hostname)) return { allow: false, reason: `${url.origin} is an internal address` };
  return { allow: true };
}
