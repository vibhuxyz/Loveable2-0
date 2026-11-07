import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { createServer, type Server } from "node:http";
import { PackagePolicy, parseRegistryRequest, startPackageProxy, type PackageProxy } from "../src";

const UPSTREAM_FILE_CONTENT = "tarball-bytes";
const FORBIDDEN = 403;
const UNSUPPORTED_PATHS = ["/-/v1/search?text=x", "/-/user/org.couchdb.user:x", "/../etc/passwd", "/UPPERCASE", "/a%2f..%2fb"] as const;

function fakeUpstream(port: () => number): Server {
  return createServer((req, res) => {
    const path = (req.url ?? "/").split("?")[0] ?? "/";
    if (path.endsWith(".tgz")) return void res.end(UPSTREAM_FILE_CONTENT);
    const name = decodeURIComponent(path.slice(1));
    const dependencies = name === "approved" ? { "inner-dep": "^1.0.0", "git-dep": "github:evil/repo", aliased: "npm:real-target@^2" } : {};
    const base = `http://127.0.0.1:${port()}`;
    const body = { name, versions: { "1.0.0": { name, version: "1.0.0", dependencies, dist: { tarball: `${base}/${name}/-/${name}-1.0.0.tgz` } } } };
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(body));
  });
}

describe("parseRegistryRequest", () => {
  it("understands packuments, scoped packuments and tarballs", () => {
    expect(parseRegistryRequest("GET", "/react")).toEqual({ kind: "packument", name: "react" });
    expect(parseRegistryRequest("GET", "/@scope%2fpkg")).toEqual({ kind: "packument", name: "@scope/pkg" });
    expect(parseRegistryRequest("GET", "/@scope/pkg")).toEqual({ kind: "packument", name: "@scope/pkg" });
    expect(parseRegistryRequest("GET", "/react/-/react-18.2.0.tgz")).toEqual({ kind: "tarball", name: "react", file: "react-18.2.0.tgz" });
  });

  it("refuses search, publish, user and malformed paths", () => {
    const kinds = UNSUPPORTED_PATHS.map((path) => parseRegistryRequest("GET", path).kind);
    expect(kinds).toEqual(UNSUPPORTED_PATHS.map(() => "unsupported"));
    expect(parseRegistryRequest("PUT", "/react").kind).toBe("unsupported");
  });
});

describe("PackagePolicy", () => {
  it("allows approved packages and only what their manifests depend on", () => {
    const policy = new PackagePolicy(["approved"]);
    expect([policy.isAllowed("approved"), policy.isAllowed("inner-dep"), policy.isAllowed("evil")]).toEqual([true, false, false]);
    policy.learnDependencies({ versions: { "1.0.0": { dependencies: { "inner-dep": "^1", "from-git": "github:x/y", "from-url": "https://x/y.tgz" }, optionalDependencies: { fsevents: "^2" } } } });
    expect([policy.isAllowed("inner-dep"), policy.isAllowed("fsevents"), policy.isAllowed("from-git"), policy.isAllowed("from-url")]).toEqual([true, true, false, false]);
  });

  it("follows an npm alias to the real package", () => {
    const policy = new PackagePolicy(["approved"]);
    policy.learnDependencies({ versions: { "1.0.0": { dependencies: { nickname: "npm:real-target@^2" } } } });
    expect([policy.isAllowed("real-target"), policy.isAllowed("nickname")]).toEqual([true, false]);
  });
});

describe("package proxy, independent of which command asks", () => {
  let upstream: Server;
  let proxy: PackageProxy;
  let upstreamPort = 0;

  beforeAll(async () => {
    upstream = fakeUpstream(() => upstreamPort);
    await new Promise<void>((resolveListen) => upstream.listen(0, "127.0.0.1", () => resolveListen()));
    upstreamPort = (upstream.address() as { port: number }).port;
    proxy = await startPackageProxy({ allowedPackages: ["approved"], upstreamUrl: `http://127.0.0.1:${upstreamPort}` });
  });
  afterAll(async () => {
    await proxy.stop();
    upstream.close();
  });

  it("serves an approved package and rewrites its tarball URL through the proxy", async () => {
    const response = await fetch(`${proxy.url}/approved`);
    const body = (await response.json()) as { versions: Record<string, { dist: { tarball: string } }> };
    expect(response.status).toBe(200);
    expect(body.versions["1.0.0"]?.dist.tarball.startsWith(proxy.url)).toBe(true);
    const tarball = await fetch(body.versions["1.0.0"]?.dist.tarball ?? "");
    expect(await tarball.text()).toBe(UPSTREAM_FILE_CONTENT);
  });

  it("serves what an approved package depends on, but not its git dependency or any unapproved name", async () => {
    const [inner, git, evil, evilTarball] = await Promise.all([
      fetch(`${proxy.url}/inner-dep`), fetch(`${proxy.url}/git-dep`), fetch(`${proxy.url}/evil-pkg`), fetch(`${proxy.url}/evil-pkg/-/evil-pkg-1.0.0.tgz`),
    ]);
    expect([inner.status, git.status, evil.status, evilTarball.status]).toEqual([200, FORBIDDEN, FORBIDDEN, FORBIDDEN]);
    expect(await evil.text()).toContain("not an approved dependency");
  });

  it("refuses unsupported registry operations", async () => {
    const statuses = await Promise.all(UNSUPPORTED_PATHS.map(async (path) => (await fetch(`${proxy.url}${path}`)).status));
    expect(statuses).toEqual(UNSUPPORTED_PATHS.map(() => FORBIDDEN));
  });

  it("an empty allowlist refuses everything (fail closed)", async () => {
    const closed = await startPackageProxy({ allowedPackages: [], upstreamUrl: `http://127.0.0.1:${upstreamPort}` });
    const response = await fetch(`${closed.url}/approved`);
    await closed.stop();
    expect(response.status).toBe(FORBIDDEN);
  });
});
