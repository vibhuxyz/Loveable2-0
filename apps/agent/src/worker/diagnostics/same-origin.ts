import { redactSecrets } from "@repo/contracts";

export type RedirectStep = { readonly kind: "follow"; readonly url: URL } | { readonly kind: "cross-origin"; readonly destination: string } | { readonly kind: "invalid"; readonly reason: string };

function parse(raw: string, base: string): URL | undefined {
  try {
    return new URL(raw, base);
  } catch (error) {
    if (error instanceof TypeError) return undefined;
    throw error;
  }
}

export function resolveSameOrigin(baseUrl: string, target: string): URL | string {
  const url = parse(target, baseUrl);
  if (!url) return `"${target}" is not a valid URL or path.`;
  if (url.origin !== new URL(baseUrl).origin) return `Only the app itself (${new URL(baseUrl).origin}) can be requested; "${url.origin}" is another origin.`;
  return url;
}

export function nextRedirect(baseUrl: string, current: URL, location: string | null): RedirectStep {
  if (!location) return { kind: "invalid", reason: "the redirect had no Location header" };
  const next = parse(location, current.href);
  if (!next) return { kind: "invalid", reason: "the redirect Location is not a valid URL" };
  if (next.origin !== new URL(baseUrl).origin) return { kind: "cross-origin", destination: redactSecrets(`${next.origin}${next.pathname}`) };
  return { kind: "follow", url: next };
}
