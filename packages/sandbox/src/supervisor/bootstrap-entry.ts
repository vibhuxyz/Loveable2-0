import { startSupervisor } from "./server";

// Bundled by providers/e2b-bundle.ts and uploaded into the box — this is
// the one process the E2B provider starts there. Local mode never runs
// this file; it calls startSupervisor() directly in-process instead.
const port = Number(process.env.SUPERVISOR_PORT ?? 39911);
const sandboxRoot = process.env.SUPERVISOR_ROOT ?? "/workspace";

function readPackageAllowlist(): readonly string[] | undefined {
  const raw = process.env.SUPERVISOR_PACKAGE_ALLOWLIST;
  if (raw === undefined) return undefined;
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every((entry) => typeof entry === "string")) {
    throw new Error("SUPERVISOR_PACKAGE_ALLOWLIST must be a JSON array of package names");
  }
  return parsed;
}

startSupervisor({
  port,
  sandboxRoot,
  packageAllowlist: readPackageAllowlist(),
  upstreamRegistryUrl: process.env.SUPERVISOR_UPSTREAM_REGISTRY,
}).then((instance) => {
  console.log(`supervisor listening on ${instance.baseUrl}`);
});
