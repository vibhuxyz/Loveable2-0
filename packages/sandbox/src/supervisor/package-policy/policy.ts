const PACKAGE_NAME = /^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
const TARBALL_FILE = /^[a-z0-9][a-z0-9._~+-]*\.tgz$/i;
const MAX_TRANSITIVE_PACKAGES = 5_000;
const NPM_ALIAS_PREFIX = "npm:";
const DIRECT_FETCH_MARKERS = ["://", "git+", "github:", "file:", "link:", "workspace:"] as const;

export type RegistryRequest =
  | { readonly kind: "ping" }
  | { readonly kind: "audit" }
  | { readonly kind: "packument"; readonly name: string }
  | { readonly kind: "tarball"; readonly name: string; readonly file: string }
  | { readonly kind: "unsupported" };

function decodeName(raw: string): string | undefined {
  try {
    const decoded = decodeURIComponent(raw);
    return PACKAGE_NAME.test(decoded) ? decoded : undefined;
  } catch {
    return undefined;
  }
}

export function parseRegistryRequest(method: string, pathname: string): RegistryRequest {
  if (pathname === "/-/ping") return { kind: "ping" };
  if (pathname.startsWith("/-/npm/v1/security/")) return { kind: "audit" };
  if (pathname.startsWith("/-/") || method !== "GET") return { kind: "unsupported" };
  const segments = pathname.split("/").slice(1);
  const isScoped = segments[0]?.startsWith("@") === true && segments[1] !== undefined && !segments[0].includes("%2");
  const nameSegments = isScoped ? 2 : 1;
  const name = decodeName(segments.slice(0, nameSegments).join("/"));
  if (!name) return { kind: "unsupported" };
  const rest = segments.slice(nameSegments);
  if (rest.length === 0) return { kind: "packument", name };
  const [dash, file] = rest;
  if (rest.length === 2 && dash === "-" && file !== undefined && TARBALL_FILE.test(file)) return { kind: "tarball", name, file };
  return { kind: "unsupported" };
}

function dependencyTarget(name: string, spec: unknown): string | undefined {
  if (typeof spec !== "string") return name;
  if (spec.startsWith(NPM_ALIAS_PREFIX)) {
    const aliased = spec.slice(NPM_ALIAS_PREFIX.length);
    const at = aliased.lastIndexOf("@");
    return at > 0 ? aliased.slice(0, at) : aliased;
  }
  return DIRECT_FETCH_MARKERS.some((marker) => spec.includes(marker)) ? undefined : name;
}

export class PackagePolicy {
  private readonly roots: ReadonlySet<string>;
  private readonly reachable = new Set<string>();

  constructor(allowedPackages: readonly string[]) {
    this.roots = new Set(allowedPackages);
  }

  isAllowed(name: string): boolean {
    return this.roots.has(name) || this.reachable.has(name);
  }

  isRoot(name: string): boolean {
    return this.roots.has(name);
  }

  learnDependencies(packument: unknown): number {
    if (typeof packument !== "object" || packument === null) return 0;
    const versions = (packument as { versions?: Record<string, Record<string, unknown>> }).versions ?? {};
    let learned = 0;
    for (const manifest of Object.values(versions)) {
      for (const field of ["dependencies", "optionalDependencies"] as const) {
        const declared = manifest[field];
        if (typeof declared !== "object" || declared === null) continue;
        for (const [name, spec] of Object.entries(declared)) {
          const target = dependencyTarget(name, spec);
          if (!target || !PACKAGE_NAME.test(target) || this.reachable.has(target)) continue;
          if (this.reachable.size >= MAX_TRANSITIVE_PACKAGES) return learned;
          this.reachable.add(target);
          learned += 1;
        }
      }
    }
    return learned;
  }
}

export function rewriteTarballUrls(packument: unknown, upstreamBase: string, proxyBase: string): unknown {
  if (typeof packument !== "object" || packument === null) return packument;
  const versions = (packument as { versions?: Record<string, { dist?: { tarball?: string } }> }).versions ?? {};
  for (const manifest of Object.values(versions)) {
    const tarball = manifest.dist?.tarball;
    if (manifest.dist && typeof tarball === "string" && tarball.startsWith(upstreamBase)) {
      manifest.dist.tarball = `${proxyBase}${tarball.slice(upstreamBase.length)}`;
    }
  }
  return packument;
}
