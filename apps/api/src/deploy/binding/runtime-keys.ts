import type { VerificationIdentity } from "@repo/contracts";
import type { RuntimeKeyCheck } from "./types";

const DEV_ONLY_KEYS: ReadonlySet<string> = new Set(["HOSTNAME", "NEXT_TELEMETRY_DISABLED", "NODE_ENV", "PORT"]);

export function checkRuntimeKeys(identity: VerificationIdentity, productionKeys: ReadonlySet<string>): RuntimeKeyCheck {
  if (!identity.runtimeConfigKeys) return { kind: "unknown" };
  const missing = identity.runtimeConfigKeys.filter((key) => !DEV_ONLY_KEYS.has(key) && !productionKeys.has(key));
  return missing.length === 0 ? { kind: "complete" } : { kind: "missing", keys: [...missing].sort() };
}
